import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  TrelloApiError,
  listBoards,
  getBoard,
  getListCards,
  getCard,
  getMyCards,
  createCard,
  updateCard,
  moveCard,
  addComment,
  getCardChecklists,
  addChecklistItem,
  updateChecklistItem,
} from './trello.js';

type ToolResult = { content: Array<{ type: 'text'; text: string }>; isError?: true };

function ok(data: unknown): ToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

function err(e: unknown): ToolResult {
  const msg = e instanceof TrelloApiError ? e.message : String(e);
  return { content: [{ type: 'text', text: msg }], isError: true };
}

export function registerTools(server: McpServer): void {
  // ── Boards ──────────────────────────────────────────────────────────────────

  server.registerTool(
    'list_boards',
    {
      title: 'List Boards',
      description: 'List all open Trello boards the current user has access to. Use this first to discover board IDs.',
      inputSchema: z.object({}),
    },
    async () => {
      try { return ok(await listBoards()); } catch (e) { return err(e); }
    }
  );

  server.registerTool(
    'get_board',
    {
      title: 'Get Board',
      description: 'Get board details and its open lists (columns). Use this to see column names and IDs for moving cards or querying cards by list.',
      inputSchema: z.object({
        boardId: z.string().describe('The Trello board ID'),
      }),
    },
    async ({ boardId }) => {
      try { return ok(await getBoard(boardId)); } catch (e) { return err(e); }
    }
  );

  // ── Cards ───────────────────────────────────────────────────────────────────

  server.registerTool(
    'get_list_cards',
    {
      title: 'Get List Cards',
      description: 'Get all cards in a specific list (column). Use get_board first to find list IDs.',
      inputSchema: z.object({
        listId: z.string().describe('The Trello list ID'),
      }),
    },
    async ({ listId }) => {
      try { return ok(await getListCards(listId)); } catch (e) { return err(e); }
    }
  );

  server.registerTool(
    'get_card',
    {
      title: 'Get Card',
      description: 'Get full card details including description, due date, assigned members, checklists, and the last 5 comments.',
      inputSchema: z.object({
        cardId: z.string().describe('The Trello card ID'),
      }),
    },
    async ({ cardId }) => {
      try { return ok(await getCard(cardId)); } catch (e) { return err(e); }
    }
  );

  server.registerTool(
    'get_my_cards',
    {
      title: 'Get My Cards',
      description: 'Get all cards assigned to the current user. Optionally filter by board.',
      inputSchema: z.object({
        boardId: z.string().optional().describe('Optional: filter to cards on a specific board'),
      }),
    },
    async ({ boardId }) => {
      try { return ok(await getMyCards(boardId)); } catch (e) { return err(e); }
    }
  );

  server.registerTool(
    'create_card',
    {
      title: 'Create Card',
      description: 'Create a new card in a list. Use get_board to find the target list ID.',
      inputSchema: z.object({
        listId: z.string().describe('The list ID to add the card to'),
        name: z.string().describe('Card title'),
        desc: z.string().optional().describe('Card description (markdown supported)'),
        due: z.string().optional().describe('Due date in ISO 8601 format, e.g. 2025-12-31T17:00:00.000Z'),
      }),
    },
    async ({ listId, name, desc, due }) => {
      try { return ok(await createCard({ listId, name, desc, due })); } catch (e) { return err(e); }
    }
  );

  server.registerTool(
    'update_card',
    {
      title: 'Update Card',
      description: 'Update a card\'s name, description, due date, or completion status. Only provide fields you want to change.',
      inputSchema: z.object({
        cardId: z.string().describe('The Trello card ID'),
        name: z.string().optional().describe('New card title'),
        desc: z.string().optional().describe('New card description'),
        due: z.string().nullable().optional().describe('New due date (ISO 8601) or null to clear it'),
        dueComplete: z.boolean().optional().describe('Mark the due date as complete/incomplete'),
        closed: z.boolean().optional().describe('Archive (true) or unarchive (false) the card'),
      }),
    },
    async ({ cardId, name, desc, due, dueComplete, closed }) => {
      try {
        return ok(await updateCard(cardId, { name, desc, due, dueComplete, closed }));
      } catch (e) { return err(e); }
    }
  );

  server.registerTool(
    'move_card',
    {
      title: 'Move Card',
      description: 'Move a card to a different list (column). Use this to update task status, e.g. move from "In Progress" to "Done".',
      inputSchema: z.object({
        cardId: z.string().describe('The Trello card ID'),
        listId: z.string().describe('The destination list ID'),
      }),
    },
    async ({ cardId, listId }) => {
      try { return ok(await moveCard(cardId, listId)); } catch (e) { return err(e); }
    }
  );

  // ── Comments ─────────────────────────────────────────────────────────────────

  server.registerTool(
    'add_comment',
    {
      title: 'Add Comment',
      description: 'Add a comment to a card. Use this to log progress, decisions, or notes on a task.',
      inputSchema: z.object({
        cardId: z.string().describe('The Trello card ID'),
        text: z.string().describe('Comment text (markdown supported)'),
      }),
    },
    async ({ cardId, text }) => {
      try { return ok(await addComment(cardId, text)); } catch (e) { return err(e); }
    }
  );

  // ── Checklists ───────────────────────────────────────────────────────────────

  server.registerTool(
    'get_card_checklists',
    {
      title: 'Get Card Checklists',
      description: 'Get all checklists and their items on a card. Returns checklist IDs needed to add new items.',
      inputSchema: z.object({
        cardId: z.string().describe('The Trello card ID'),
      }),
    },
    async ({ cardId }) => {
      try { return ok(await getCardChecklists(cardId)); } catch (e) { return err(e); }
    }
  );

  server.registerTool(
    'add_checklist_item',
    {
      title: 'Add Checklist Item',
      description: 'Add a new item to an existing checklist on a card. Use get_card_checklists to find the checklist ID.',
      inputSchema: z.object({
        checklistId: z.string().describe('The checklist ID to add the item to'),
        name: z.string().describe('The checklist item text'),
      }),
    },
    async ({ checklistId, name }) => {
      try { return ok(await addChecklistItem(checklistId, name)); } catch (e) { return err(e); }
    }
  );

  server.registerTool(
    'update_checklist_item',
    {
      title: 'Update Checklist Item',
      description: 'Mark a checklist item as complete or incomplete.',
      inputSchema: z.object({
        cardId: z.string().describe('The Trello card ID that owns the checklist'),
        checklistItemId: z.string().describe('The checklist item ID'),
        state: z.enum(['complete', 'incomplete']).describe('New state for the item'),
      }),
    },
    async ({ cardId, checklistItemId, state }) => {
      try { return ok(await updateChecklistItem(cardId, checklistItemId, state)); } catch (e) { return err(e); }
    }
  );
}
