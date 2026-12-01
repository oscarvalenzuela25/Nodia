import { useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { FinanceOwnerContext } from "../../infrastructure/FinanceOwnerContext";
import * as demo from "../../infrastructure/demoFinance";
import { FinancePageContent } from "../PersonalFinance/PersonalFinance";

const scope = { demo };

export default function DemoPersonalFinance() {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("sm"));
  return (
    <FinanceOwnerContext value={scope}>
      <FinancePageContent mobile={mobile} />
    </FinanceOwnerContext>
  );
}
