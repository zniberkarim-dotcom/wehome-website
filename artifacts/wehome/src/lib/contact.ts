/** WeHome's own contact details. Public pages route enquiries here. */
export const CENTRAL_PHONE = "+212653535156";
export const CENTRAL_PHONE_LABEL = "+212 6 53 53 51 56";
export const CENTRAL_EMAIL = "contact@wehome.ma";

export function centralWhatsAppUrl(message: string): string {
  return `https://wa.me/${CENTRAL_PHONE.slice(1)}?text=${message}`;
}
