import StorageOutlined from "@mui/icons-material/StorageOutlined";
import { alpha, styled } from "@mui/material/styles";

const frame = {
  boxSizing: "border-box",
  display: "block",
  flex: "0 0 auto",
  padding: 2,
  borderRadius: "0.15rem",
} as const;

export const BrandImage = styled("img")(({ theme }) => ({
  ...frame,
  boxShadow: `inset 0 0 0 1px ${alpha(theme.palette.common.black, 0.15)}`,
  backgroundColor: theme.palette.common.white,
  objectFit: "contain",
}));

export const GenericEngineMark = styled(StorageOutlined)(({ theme }) => ({
  ...frame,
  backgroundColor: theme.palette.action.hover,
  boxShadow: `inset 0 0 0 1px ${theme.palette.divider}`,
}));
