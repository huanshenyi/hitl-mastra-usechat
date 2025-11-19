'use client';

import { Trash2, MessageSquare, CheckIcon, XIcon, Loader2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useState, useEffect, useRef } from 'react';
import { getMessagesByResource, getUserThreads, type MastraMessage } from './actions';
import { useUserIdentity } from '@/hooks/use-user-identity';
import { useSessionManager } from '@/hooks/use-session-manager';
import { SessionControlPanel } from '@/components/session-control-panel';
import { ThreadList } from '@/components/thread-list';
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from '@/src/components/ai-elements/tool';
import {
  Confirmation,
  ConfirmationAccepted,
  ConfirmationAction,
  ConfirmationActions,
  ConfirmationRejected,
  ConfirmationRequest,
  ConfirmationTitle,
} from '@/src/components/ai-elements/confirmation';

interface ToolCall {
  id: string;
  name: string;
  args: any;
  result?: any;
  suspended?: boolean;
  state: 'input-available' | 'approval-requested' | 'approval-responded' | 'output-available' | 'output-error' | 'output-denied';
}

const HitlNativePage = () => {
  const [text, setText] = useState<string>('');
  const [messages, setMessages] = useState<MastraMessage[]>([]);
  const [toolCalls, setToolCalls] = useState<ToolCall[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [threadId, setThreadId] = useState<string | undefined>(undefined);
  const [runId, setRunId] = useState<string | undefined>(undefined);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { userId, setUserId, isLoading: isLoadingUserId } = useUserIdentity();
  const { sessionId, createNewSession } = useSessionManager();


  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, toolCalls]);

  // Fetch existing messages on mount
  useEffect(() => {
    if (!userId || isLoadingUserId) return;

    const fetchMessages = async () => {
      const existingMessages = await getMessagesByResource(userId, sessionId);
      if (existingMessages && existingMessages.length > 0) {
        setMessages(existingMessages);
      }
    };
    fetchMessages();
  }, [userId, sessionId, isLoadingUserId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!text.trim()) {
      return;
    }

    const userMessage: MastraMessage = {
      id: String(Date.now()),
      role: 'user',
      content: text,
    };

    setMessages(prev => [...prev, userMessage]);
    setText('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/hitl-native', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            ...messages.map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: text }
          ],
          userId,
          sessionId,
          threadId,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to send message');
      }

      await processStream(response);
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const processStream = async (response: Response) => {
    const reader = response.body?.getReader();
    if (!reader) return;

    const decoder = new TextDecoder();
    let buffer = '';
    let currentMessage = '';
    let currentMessageId = String(Date.now());
    let currentToolCalls: ToolCall[] = [];

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = JSON.parse(line.slice(6));

            if (data.type === 'metadata') {
              setThreadId(data.threadId);
              setRunId(data.runId);
            } else if (data.type === 'text-start') {
              // Start of a new assistant message
              currentMessage = '';
              currentMessageId = String(Date.now());
            } else if (data.type === 'text-delta') {
              // Streaming text chunk
              currentMessage += data.payload.text;
              setMessages(prev => {
                const newMessages = [...prev];
                const lastMsg = newMessages[newMessages.length - 1];
                if (lastMsg && lastMsg.role === 'assistant' && lastMsg.id === currentMessageId) {
                  lastMsg.content = currentMessage;
                } else {
                  newMessages.push({
                    id: currentMessageId,
                    role: 'assistant',
                    content: currentMessage,
                  });
                }
                return newMessages;
              });
            } else if (data.type === 'tool-call') {
              const toolCall: ToolCall = {
                id: data.payload.toolCallId,
                name: data.payload.toolName,
                args: data.payload.args,
                state: 'input-available',
              };
              currentToolCalls.push(toolCall);
              setToolCalls(prev => [...prev, toolCall]);
            } else if (data.type === 'tool-call-suspended') {
              const suspendedCall: ToolCall = {
                id: data.payload.toolCallId,
                name: data.payload.toolName,
                args: data.payload.suspendPayload,
                suspended: true,
                state: 'approval-requested',
              };
              setToolCalls(prev => {
                const newCalls = [...prev];
                const existingIdx = newCalls.findIndex(c => c.id === suspendedCall.id);
                if (existingIdx >= 0) {
                  newCalls[existingIdx] = suspendedCall;
                } else {
                  newCalls.push(suspendedCall);
                }
                return newCalls;
              });
            } else if (data.type === 'tool-result') {
              const { toolCallId, result } = data.payload;
              setToolCalls(prev => {
                const newCalls = [...prev];
                const existingIdx = newCalls.findIndex(c => c.id === toolCallId);
                if (existingIdx >= 0) {
                  newCalls[existingIdx].result = result;
                  newCalls[existingIdx].suspended = false;
                  newCalls[existingIdx].state = 'output-available';
                }
                return newCalls;
              });
            } else if (data.type === 'text-end') {
              // Text streaming complete for this message
              console.log('Text streaming complete for message:', currentMessageId);
            } else if (data.type === 'finish') {
              console.log('Stream finished');
              currentMessage = '';
              currentMessageId = String(Date.now());
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  };

  const handleApproval = async (toolCallId: string, approved: boolean) => {
    if (!runId) {
      console.error('No runId available for approval');
      return;
    }

    try {
      const response = await fetch('/api/hitl-native/resume', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          runId,
          toolCallId,
          approved,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to process approval');
      }

      // Process the resume stream
      await processStream(response);

      // Remove the tool call from the list after processing
      setToolCalls(prev => prev.filter(call => call.id !== toolCallId));
    } catch (error) {
      console.error('Error handling approval:', error);
    }
  };

  // 新しいセッションを作成
  const handleNewSession = () => {
    createNewSession();
    setMessages([]);
    setThreadId(undefined);
    setToolCalls([]);
    setText('');
  };

  // スレッド選択時の処理
  const handleThreadSelect = async (selectedThreadId: string) => {
    try {
      const threadMessages = await getMessagesByResource(userId, selectedThreadId);
      setMessages(threadMessages);
      setThreadId(selectedThreadId);
      setToolCalls([]);
      setText('');
    } catch (error) {
      console.error('Failed to load thread messages:', error);
    }
  };

  if (isLoadingUserId) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2Icon className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col">
      {/* ヘッダー */}
      <SessionControlPanel
        userId={userId}
        sessionId={sessionId}
        threadId={threadId}
        onUserIdChange={setUserId}
        onNewSession={handleNewSession}
      />

      {/* メインコンテンツ */}
      <div className="flex flex-1 overflow-hidden">
        {/* 左サイドバー: スレッド一覧 */}
        <div className="w-64">
          <ThreadList
            userId={userId}
            currentThreadId={threadId}
            onThreadSelect={handleThreadSelect}
            onNewThread={handleNewSession}
          />
        </div>

        {/* チャットエリア */}
        <div className="flex flex-1 flex-col border-l">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && toolCalls.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <MessageSquare className="size-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-semibold mb-2">メッセージがありません</h3>
                <p className="text-sm text-muted-foreground">
                  削除したいテーブル名とレコード数を入力してください
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  (11件以上で承認が必要になります)
                </p>
              </div>
            ) : (
              <>
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex gap-3 ${
                      message.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-[80%] rounded-lg p-4 ${
                        message.role === 'user'
                          ? 'bg-blue-500 text-white'
                          : 'bg-gray-100 text-gray-900'
                      }`}
                    >
                      <div className="whitespace-pre-wrap">{message.content}</div>
                    </div>
                  </div>
                ))}

                {/* Display all tool calls with ai-elements */}
                {toolCalls.map((call) => (
                  <Tool key={call.id} defaultOpen={call.state === 'approval-requested' || call.state === 'output-available'}>
                    <ToolHeader
                      state={call.state as any}
                      title={call.name}
                      type={`tool-${call.name}` as any}
                    />
                    <ToolContent>
                      <ToolInput input={call.args} />

                      {/* Approval UI for suspended tools */}
                      {call.state === 'approval-requested' && (
                        <Confirmation approval={{ id: call.id }} state="approval-requested">
                          <ConfirmationTitle>
                            <ConfirmationRequest>
                              {call.args.message || `${call.args.table}テーブルから${call.args.count}件のレコードを削除しようとしています。この操作は取り消すことができません。`}
                            </ConfirmationRequest>
                            <ConfirmationAccepted>
                              <CheckIcon className="size-4 text-green-600 dark:text-green-400" />
                              <span>承認済み</span>
                            </ConfirmationAccepted>
                            <ConfirmationRejected>
                              <XIcon className="size-4 text-destructive" />
                              <span>拒否されました</span>
                            </ConfirmationRejected>
                          </ConfirmationTitle>
                          <ConfirmationActions>
                            <ConfirmationAction
                              onClick={() => handleApproval(call.id, false)}
                              variant="outline"
                            >
                              拒否する
                            </ConfirmationAction>
                            <ConfirmationAction
                              onClick={() => handleApproval(call.id, true)}
                              variant="default"
                            >
                              承認する
                            </ConfirmationAction>
                          </ConfirmationActions>
                        </Confirmation>
                      )}

                      {/* Output for completed tools */}
                      {call.state === 'output-available' && call.result && (
                        <>
                          <Confirmation
                            approval={{ id: call.id, approved: true }}
                            state="output-available"
                          >
                            <ConfirmationTitle>
                              <ConfirmationRequest>
                                {call.args.message || `${call.args.table}テーブルから${call.args.count}件のレコードを削除`}
                              </ConfirmationRequest>
                              <ConfirmationAccepted>
                                <CheckIcon className="size-4 text-green-600 dark:text-green-400" />
                                <span>承認済み</span>
                              </ConfirmationAccepted>
                            </ConfirmationTitle>
                          </Confirmation>
                          <ToolOutput
                            output={JSON.stringify(call.result, null, 2)}
                            errorText={undefined}
                          />
                        </>
                      )}

                      {/* Error output */}
                      {call.state === 'output-error' && (
                        <ToolOutput
                          output={undefined}
                          errorText={call.result?.message || 'エラーが発生しました'}
                        />
                      )}
                    </ToolContent>
                  </Tool>
                ))}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* 入力エリア */}
          <div className="border-t p-4">
            <form onSubmit={handleSubmit} className="space-y-2">
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="例: usersテーブルから15件のレコードを削除"
                className="min-h-[100px] resize-none"
                disabled={isLoading}
              />
              <div className="flex justify-between items-center">
                <p className="text-xs text-muted-foreground">
                  Enterで送信、Shift+Enterで改行
                </p>
                <Button type="submit" disabled={!text.trim() || isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2Icon className="size-4 mr-2 animate-spin" />
                      送信中...
                    </>
                  ) : (
                    '送信'
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HitlNativePage;
