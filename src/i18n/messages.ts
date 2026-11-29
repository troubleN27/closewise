import ru from "../../messages/ru.json";
import en from "../../messages/en.json";
import type { Locale } from "./routing";

const MESSAGES = { ru, en } as const;

export type Messages = typeof ru;

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale];
}
