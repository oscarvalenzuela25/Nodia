import { Paper, styled } from "@mui/material";
export { CvProfilesHeadingRow as ProfilesHeader } from "../NodiaCv/styles";

export const ProfileNotice = styled(Paper)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  gap: theme.spacing(1.5),
  padding: theme.spacing(2),
  textAlign: "center",
  [theme.breakpoints.up("sm")]: { alignItems: "center", padding: theme.spacing(4) },
}));

export const profileAction = { minHeight: 44, width: { xs: "100%", sm: "auto" }, flexShrink: 0 };
