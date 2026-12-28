import assert from "node:assert/strict";
import test from "node:test";
import { unreadMessages } from "./chat-inbox";
import type { ConversationListItem } from "./chat-api";

test("o contador soma só as não lidas da caixa carregada", () => {
  const items = [{ id: "booking", _count: { messages: 2 } }, { id: "older" }, { id: "lead", _count: { messages: 1 } }] as ConversationListItem[];
  assert.equal(unreadMessages(items), 3);
  assert.equal(unreadMessages([]), 0);
});
