import { Alert } from "react-native";
import { cash } from "./ui";
import { loanProducts, loanQuote, type Arg, type Command } from "./workshop";
import { engineWorkshop as w } from "./i18n/engineWorkshop";

type Quote = ReturnType<typeof loanQuote>;
/**
 * Kredi açan her işlem (kredi kullanımı, makine finansmanı) bu onay penceresinden geçer:
 * oyuncu tutarı, faizi, toplam geri ödemeyi ve vadeyi görüp onaylamadan borç oluşmaz.
 * Onaylanan toplam motora iletilir; koşullar o arada değiştiyse işlem reddedilir.
 */
export function askLoan(
  q: Quote,
  execute: (cmd: Command, arg?: number | Arg) => void,
  cmd: "borrow" | "upgrade",
) {
  Alert.alert(
    loanProducts[q.kind].name,
    w.consent.loanBody(cash(q.amount), cash(q.interest), cash(q.total), q.days),
    [
      { text: w.consent.cancel, style: "cancel" },
      {
        text: w.consent.confirm,
        onPress: () =>
          execute(
            cmd,
            cmd === "borrow"
              ? { loan: q.kind, qty: q.amount, quote: q.total }
              : { loan: q.kind, quote: q.total },
          ),
      },
    ],
  );
}
