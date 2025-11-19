'use client';
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from '@/src/components/ai-elements/conversation';
import {
  Message,
  MessageContent,
  MessageResponse,
  MessageActions,
  MessageAction,
} from '@/src/components/ai-elements/message';
import {
  PromptInput,
  PromptInputActionAddAttachments,
  PromptInputActionMenu,
  PromptInputActionMenuContent,
  PromptInputActionMenuTrigger,
  PromptInputAttachment,
  PromptInputAttachments,
  PromptInputBody,
  PromptInputButton,
  PromptInputHeader,
  type PromptInputMessage,
  PromptInputSelect,
  PromptInputSelectContent,
  PromptInputSelectItem,
  PromptInputSelectTrigger,
  PromptInputSelectValue,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputTools,
} from '@/src/components/ai-elements/prompt-input';
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from '@/src/components/ai-elements/tool';
import { Fragment, useState, useEffect } from 'react';
import { useChat } from '@ai-sdk/react';
import { CopyIcon, GlobeIcon, RefreshCcwIcon, Check, X, Trash2 } from 'lucide-react';
import {
  Source,
  Sources,
  SourcesContent,
  SourcesTrigger,
} from '@/src/components/ai-elements/sources';
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from '@/src/components/ai-elements/reasoning';
import { Loader } from '@/src/components/ai-elements/loader';
import { Button } from '@/components/ui/button';
import { getMessages } from './actions';
import { useUserIdentity } from '@/hooks/use-user-identity';
import { useSessionManager } from '@/hooks/use-session-manager';
import { SessionControlPanel } from '@/components/session-control-panel';
import { ThreadList } from '@/components/thread-list';
import { Loader2Icon } from 'lucide-react';
const models = [
  {
    name: 'GPT 4o',
    value: 'openai/gpt-4o',
  },
  {
    name: 'Deepseek R1',
    value: 'deepseek/deepseek-r1',
  },
];

const ChatBotDemo = () => {
  const [input, setInput] = useState('');
  const [model, setModel] = useState<string>(models[0].value);
  const [webSearch, setWebSearch] = useState(false);
  const [threadId, setThreadId] = useState<string | undefined>(undefined);
  const [runId, setRunId] = useState<string | undefined>(undefined);

  const { userId, setUserId, isLoading: isLoadingUserId } = useUserIdentity();
  const { sessionId, createNewSession } = useSessionManager();

  const { messages, sendMessage, status, regenerate, setMessages } = useChat({
    onFinish({ message }) {
      // Extract threadId and runId from metadata
      if (message.metadata) {
        const metadata = message.metadata as { threadId?: string; userId?: string; runId?: string };
        if (metadata.threadId) {
          setThreadId(metadata.threadId);
        }
        if (metadata.runId) {
          setRunId(metadata.runId);
        }
      }
    }
  });

  // Handle approval/denial using Mastra's native agent methods
  const handleApproval = async (toolCallId: string, approved: boolean) => {
    if (!runId) {
      console.error('No runId available for approval');
      return;
    }

    try {
      // Call the Mastra approval endpoint
      const response = await fetch('/api/chat/approve', {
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

      // Wait a moment for the agent to complete, then refresh messages from memory
      setTimeout(async () => {
        const updatedMessages = await getMessages(userId, sessionId);
        if (updatedMessages && updatedMessages.length > 0) {
          setMessages(updatedMessages);
        }
      }, 1000);
    } catch (error) {
      console.error('Error handling approval:', error);
    }
  };

  // Fetch existing messages on mount and set them
  useEffect(() => {
    if (!userId || isLoadingUserId) return;

    const fetchMessages = async () => {
      try {
        const existingMessages = await getMessages(userId, sessionId);
        if (existingMessages && existingMessages.length > 0) {
          setMessages(existingMessages);
        }
      } catch (error) {
        console.error('Failed to fetch messages:', error);
      }
    };
    fetchMessages();
  }, [userId, sessionId, setMessages, isLoadingUserId]);

  // 新しいセッションを作成
  const handleNewSession = () => {
    createNewSession();
    setMessages([]);
    setThreadId(undefined);
    setInput('');
  };

  // スレッド選択時の処理
  const handleThreadSelect = async (selectedThreadId: string) => {
    try {
      const threadMessages = await getMessages(userId, selectedThreadId);
      setMessages(threadMessages);
      setThreadId(selectedThreadId);
      setInput('');
    } catch (error) {
      console.error('Failed to load thread messages:', error);
    }
  };

  const handleSubmit = (message: PromptInputMessage) => {
    const hasText = Boolean(message.text);
    const hasAttachments = Boolean(message.files?.length);
    if (!(hasText || hasAttachments)) {
      return;
    }
    sendMessage(
      {
        text: message.text || 'Sent with attachments',
        files: message.files
      },
      {
        body: {
          model: model,
          webSearch: webSearch,
          userId: userId,
          sessionId: sessionId,
          threadId: threadId,
        },
      },
    );
    setInput('');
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
        <div className="flex flex-1 flex-col border-l" style={{ minHeight: 0 }}>
          <Conversation className="relative flex-1 overflow-hidden">
          <ConversationContent>
            {messages.map((message) => {
              // Separate tool parts from text/reasoning/source parts
              const toolParts = message.parts.filter((part) =>
                part.type.startsWith('tool-')
              );
              const contentParts = message.parts.filter(
                (part) => part.type === 'text' || part.type === 'reasoning'
              );
              const sourceParts = message.parts.filter(
                (part) => part.type === 'source-url'
              );

              return (
                <div key={message.id}>
                  {message.role === 'assistant' && sourceParts.length > 0 && (
                    <Sources>
                      <SourcesTrigger count={sourceParts.length} />
                      {sourceParts.map((part, i) => (
                        <SourcesContent key={`${message.id}-${i}`}>
                          <Source
                            key={`${message.id}-${i}`}
                            href={part.url}
                            title={part.url}
                          />
                        </SourcesContent>
                      ))}
                    </Sources>
                  )}

                  {/* Render tools */}
                  {toolParts.map((part, i) => {
                    // Type guard for tool parts with approval support
                    const partWithApproval = part as any;

                    if (
                      'state' in partWithApproval &&
                      'input' in partWithApproval &&
                      (partWithApproval.type.startsWith('tool-') || partWithApproval.type === 'dynamic-tool')
                    ) {
                      // Handle approval-requested state
                      if (partWithApproval.state === 'approval-requested' && 'approval' in partWithApproval) {
                        const approval = partWithApproval.approval;
                        const input = partWithApproval.input;

                        return (
                          <div key={`${message.id}-tool-${i}`} className="w-full rounded-lg border border-orange-300 bg-orange-50 p-4 shadow-sm mb-4">
                            <div className="flex items-start gap-3">
                              <Trash2 className="size-5 text-orange-600 mt-1 flex-shrink-0" />
                              <div className="flex-1 space-y-3">
                                <div>
                                  <h3 className="font-semibold text-orange-900">削除の承認が必要です</h3>
                                  <p className="text-sm text-orange-800 mt-1">
                                    ⚠️ この操作は取り消すことができません
                                  </p>
                                </div>
                                <div className="bg-white rounded p-3 space-y-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-medium text-gray-700">テーブル:</span>
                                    <span className="text-sm font-bold text-gray-900">{input.table}</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-medium text-gray-700">削除件数:</span>
                                    <span className="text-sm font-bold text-red-600">{input.count}件</span>
                                  </div>
                                </div>
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    variant="default"
                                    className="bg-green-600 hover:bg-green-700"
                                    onClick={() => handleApproval(approval.id, true)}
                                  >
                                    <Check className="size-4 mr-1" />
                                    承認する
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-red-300 text-red-700 hover:bg-red-50"
                                    onClick={() => handleApproval(approval.id, false)}
                                  >
                                    <X className="size-4 mr-1" />
                                    拒否する
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      // Handle other tool states
                      return (
                        <Tool
                          key={`${message.id}-tool-${i}`}
                          defaultOpen={
                            partWithApproval.state === 'output-available' ||
                            partWithApproval.state === 'output-error'
                          }
                          className="mb-4"
                        >
                          <ToolHeader
                            type={partWithApproval.type as `tool-${string}`}
                            state={partWithApproval.state}
                          />
                          <ToolContent>
                            <ToolInput input={partWithApproval.input} />
                            {partWithApproval.state === 'output-available' &&
                              'output' in partWithApproval && (
                                <ToolOutput
                                  output={JSON.stringify(partWithApproval.output, null, 2)}
                                  errorText={undefined}
                                />
                              )}
                            {partWithApproval.state === 'output-error' &&
                              'errorText' in partWithApproval && (
                                <ToolOutput
                                  output={undefined}
                                  errorText={partWithApproval.errorText}
                                />
                              )}
                          </ToolContent>
                        </Tool>
                      );
                    }
                    return null;
                  })}

                  {/* Render message content */}
                  {contentParts.length > 0 && (
                    <Message from={message.role}>
                      <MessageContent>
                        {contentParts.map((part, i) => {
                          switch (part.type) {
                            case 'text':
                              return (
                                <MessageResponse key={`${message.id}-${i}`}>
                                  {part.text}
                                </MessageResponse>
                              );
                            case 'reasoning':
                              return (
                                <Reasoning
                                  key={`${message.id}-${i}`}
                                  className="w-full"
                                  isStreaming={status === 'streaming' && i === contentParts.length - 1 && message.id === messages.at(-1)?.id}
                                >
                                  <ReasoningTrigger />
                                  <ReasoningContent>{part.text}</ReasoningContent>
                                </Reasoning>
                              );
                            default:
                              return null;
                          }
                        })}
                      </MessageContent>
                      {message.role === 'assistant' && message.id === messages.at(-1)?.id && (
                        <MessageActions>
                          <MessageAction
                            onClick={() => regenerate()}
                            label="Retry"
                          >
                            <RefreshCcwIcon className="size-3" />
                          </MessageAction>
                          <MessageAction
                            onClick={() => {
                              const textPart = contentParts.find(p => p.type === 'text');
                              if (textPart && 'text' in textPart) {
                                navigator.clipboard.writeText(textPart.text);
                              }
                            }}
                            label="Copy"
                          >
                            <CopyIcon className="size-3" />
                          </MessageAction>
                        </MessageActions>
                      )}
                    </Message>
                  )}
                </div>
              );
            })}
            {status === 'submitted' && <Loader />}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>

          {/* 入力エリア */}
          <div className="grid shrink-0 gap-4 border-t p-4">
            <PromptInput onSubmit={handleSubmit} globalDrop multiple>
          <PromptInputHeader>
            <PromptInputAttachments>
              {(attachment) => <PromptInputAttachment data={attachment} />}
            </PromptInputAttachments>
          </PromptInputHeader>
          <PromptInputBody>
            <PromptInputTextarea
              onChange={(e) => setInput(e.target.value)}
              value={input}
            />
          </PromptInputBody>
          <PromptInputFooter>
            <PromptInputTools>
              <PromptInputActionMenu>
                <PromptInputActionMenuTrigger />
                <PromptInputActionMenuContent>
                  <PromptInputActionAddAttachments />
                </PromptInputActionMenuContent>
              </PromptInputActionMenu>
              <PromptInputButton
                variant={webSearch ? 'default' : 'ghost'}
                onClick={() => setWebSearch(!webSearch)}
              >
                <GlobeIcon size={16} />
                <span>Search</span>
              </PromptInputButton>
              <PromptInputSelect
                onValueChange={(value) => {
                  setModel(value);
                }}
                value={model}
              >
                <PromptInputSelectTrigger>
                  <PromptInputSelectValue />
                </PromptInputSelectTrigger>
                <PromptInputSelectContent>
                  {models.map((model) => (
                    <PromptInputSelectItem key={model.value} value={model.value}>
                      {model.name}
                    </PromptInputSelectItem>
                  ))}
                </PromptInputSelectContent>
              </PromptInputSelect>
            </PromptInputTools>
            <PromptInputSubmit disabled={!input && !status} status={status} />
          </PromptInputFooter>
        </PromptInput>
            <p className="text-center text-xs text-muted-foreground">
              Enterで送信、Shift+Enterで改行
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
export default ChatBotDemo;