import { mastra } from "@/src/mastra";
import { stepCountIs } from "ai";

const deleteAgent = mastra.getAgent("deleteAgent");

export async function POST(req: Request) {
  const {
    messages,
    userId,
    sessionId,
    threadId: existingThreadId,
  }: {
    messages: any[];
    userId?: string;
    sessionId?: string;
    threadId?: string;
  } = await req.json();

  // Use threadId for thread management
  const threadId = existingThreadId || sessionId || `thread-${Date.now()}`;

  // Extract only the latest message since memory handles conversation history
  const latestMessage = messages[messages.length - 1];

  const stream = await deleteAgent.stream([latestMessage], {
    stopWhen: stepCountIs(5),
    memory: userId ? {
      thread: threadId,
      resource: userId,
    } : undefined,
    maxSteps: 5,
    toolChoice: "auto",
  });

  // Extract runId from stream for resume functionality
  const runId = (stream as any).runId;

  // Return Mastra's native format (not aisdk format)
  const encoder = new TextEncoder();
  const readableStream = new ReadableStream({
    async start(controller) {
      const fullStreamReader = (stream as any).fullStream.getReader();

      // Send initial metadata
      controller.enqueue(
        encoder.encode(
          `data: ${JSON.stringify({
            type: 'metadata',
            threadId,
            userId,
            runId
          })}\n\n`
        )
      );

      try {
        while (true) {
          const { done, value } = await fullStreamReader.read();
          if (done) break;

          const mastraChunk = value as any;

          // Forward Mastra chunks as-is
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(mastraChunk)}\n\n`)
          );
        }

        controller.close();
      } catch (error) {
        console.error('Stream error:', error);
        controller.error(error);
      } finally {
        fullStreamReader.releaseLock();
      }
    },
  });

  return new Response(readableStream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
