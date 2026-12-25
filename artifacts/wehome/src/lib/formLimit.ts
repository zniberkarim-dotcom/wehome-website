import { CENTRAL_PHONE_LABEL } from "./contact";

/**
 * The database limits the public forms (an hour cap in all, and a few per phone number: errcode 54000 /
 * "too_many_requests"). A visitor who hits it must understand what happened and how to reach us, not read a raw error.
 */
export function isFormLimitError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: unknown; message?: unknown };
  return (
    e.code === "54000" ||
    (typeof e.message === "string" && /too_many_requests|program_limit_exceeded/i.test(e.message))
  );
}

export const formLimitMessage = () =>
  `Vous avez déjà envoyé plusieurs demandes récemment, ou le formulaire reçoit beaucoup de demandes en ce moment. ` +
  `Votre demande n'a pas été perdue si vous avez reçu une confirmation ; sinon, réessayez dans une heure ou écrivez-nous sur WhatsApp au ${CENTRAL_PHONE_LABEL}.`;
