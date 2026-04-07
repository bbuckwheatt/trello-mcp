const API_KEY = process.env.TRELLO_API_KEY;
const TOKEN = process.env.TRELLO_TOKEN;

if (!API_KEY || !TOKEN) {
  process.stderr.write('FATAL: TRELLO_API_KEY and TRELLO_TOKEN environment variables must be set\n');
  process.exit(1);
}

const BASE = 'https://api.trello.com/1';

export class TrelloApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly path: string,
    public readonly body: string
  ) {
    super(`Trello API ${status} on ${path}: ${body}`);
    this.name = 'TrelloApiError';
  }
}

async function trelloFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = new URL(`${BASE}${path}`);
  url.searchParams.set('key', API_KEY!);
  url.searchParams.set('token', TOKEN!);

  const res = await fetch(url.toString(), {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers ?? {}),
    },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new TrelloApiError(res.status, path, body);
  }

  return res.json() as Promise<T>;
}

// ── Boards ────────────────────────────────────────────────────────────────────

export interface TrelloBoard {
  id: string;
  name: string;
  desc: string;
  url: string;
  closed: boolean;
}

export interface TrelloList {
  id: string;
  name: string;
  closed: boolean;
  idBoard: string;
  pos: number;
}

export interface TrelloBoardWithLists extends TrelloBoard {
  lists: TrelloList[];
}

export function listBoards(): Promise<TrelloBoard[]> {
  return trelloFetch('/members/me/boards?fields=id,name,desc,url,closed&filter=open');
}

export function getBoard(boardId: string): Promise<TrelloBoardWithLists> {
  return trelloFetch(
    `/boards/${boardId}?fields=id,name,desc,url&lists=open`
  );
}

// ── Cards ─────────────────────────────────────────────────────────────────────

export interface TrelloLabel {
  id: string;
  name: string;
  color: string;
}

export interface TrelloMember {
  id: string;
  fullName: string;
  username: string;
}

export interface TrelloCheckItem {
  id: string;
  name: string;
  state: 'complete' | 'incomplete';
  pos: number;
}

export interface TrelloChecklist {
  id: string;
  name: string;
  checkItems: TrelloCheckItem[];
}

export interface TrelloAction {
  id: string;
  type: string;
  date: string;
  data: { text?: string };
  memberCreator: { fullName: string; username: string };
}

export interface TrelloCard {
  id: string;
  name: string;
  desc: string;
  due: string | null;
  dueComplete: boolean;
  idList: string;
  idBoard: string;
  labels: TrelloLabel[];
  closed: boolean;
  url: string;
}

export interface TrelloCardDetail extends TrelloCard {
  members: TrelloMember[];
  checklists: TrelloChecklist[];
  actions: TrelloAction[];
}

export function getListCards(listId: string): Promise<TrelloCard[]> {
  return trelloFetch(
    `/lists/${listId}/cards?fields=id,name,desc,due,dueComplete,idList,idBoard,labels,closed,url`
  );
}

export function getCard(cardId: string): Promise<TrelloCardDetail> {
  return trelloFetch(
    `/cards/${cardId}?members=true&checklists=all&actions=commentCard&actions_limit=5&fields=id,name,desc,due,dueComplete,idList,idBoard,labels,closed,url`
  );
}

export function getMyCards(boardId?: string): Promise<TrelloCard[]> {
  const boardParam = boardId ? `&idBoard=${boardId}` : '';
  return trelloFetch(
    `/members/me/cards?filter=visible&fields=id,name,desc,due,dueComplete,idList,idBoard,labels,closed,url${boardParam}`
  );
}

export interface CreateCardParams {
  listId: string;
  name: string;
  desc?: string;
  due?: string;
}

export function createCard(params: CreateCardParams): Promise<TrelloCard> {
  const body: Record<string, string> = { idList: params.listId, name: params.name };
  if (params.desc) body.desc = params.desc;
  if (params.due) body.due = params.due;
  return trelloFetch('/cards', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export interface UpdateCardParams {
  name?: string;
  desc?: string;
  due?: string | null;
  dueComplete?: boolean;
  closed?: boolean;
}

export function updateCard(cardId: string, params: UpdateCardParams): Promise<TrelloCard> {
  return trelloFetch(`/cards/${cardId}`, {
    method: 'PUT',
    body: JSON.stringify(params),
  });
}

export function moveCard(cardId: string, listId: string): Promise<TrelloCard> {
  return trelloFetch(`/cards/${cardId}`, {
    method: 'PUT',
    body: JSON.stringify({ idList: listId }),
  });
}

// ── Comments ──────────────────────────────────────────────────────────────────

export interface TrelloComment {
  id: string;
  date: string;
  data: { text: string };
  memberCreator: { fullName: string; username: string };
}

export function addComment(cardId: string, text: string): Promise<TrelloComment> {
  return trelloFetch(`/cards/${cardId}/actions/comments`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

// ── Checklists ────────────────────────────────────────────────────────────────

export function getCardChecklists(cardId: string): Promise<TrelloChecklist[]> {
  return trelloFetch(`/cards/${cardId}/checklists`);
}

export function addChecklistItem(checklistId: string, name: string): Promise<TrelloCheckItem> {
  return trelloFetch(`/checklists/${checklistId}/checkItems`, {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export function updateChecklistItem(
  cardId: string,
  checklistItemId: string,
  state: 'complete' | 'incomplete'
): Promise<TrelloCheckItem> {
  return trelloFetch(`/cards/${cardId}/checkItem/${checklistItemId}`, {
    method: 'PUT',
    body: JSON.stringify({ state }),
  });
}
