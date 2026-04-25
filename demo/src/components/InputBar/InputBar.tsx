import { InputBarWithFix } from "./InputBarWithFix";
import { InputBarWithoutFix } from "./InputBarWithoutFix";

type Props = {
  fixEnabled: boolean;
};

// Demo-only wrapper: swaps between two completely separate implementations
// so the user can see the difference. In a real app you would only ever ship
// the fixed version — there is no runtime toggle in production code.
export function InputBar({ fixEnabled }: Props) {
  return fixEnabled ? <InputBarWithFix /> : <InputBarWithoutFix />;
}
