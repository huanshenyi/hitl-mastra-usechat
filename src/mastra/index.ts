import { PinoLogger } from '@mastra/loggers';
import { Mastra } from '@mastra/core/mastra';

import { deleteAgent } from './agents';
import { LibSQLStore } from '@mastra/libsql';

export const mastra = new Mastra({
  agents: { deleteAgent },
  logger: new PinoLogger({
    name: 'Mastra',
    level: 'info',
  }),
  storage: new LibSQLStore({
    url: "file:./mastra.db"
  }),
});
