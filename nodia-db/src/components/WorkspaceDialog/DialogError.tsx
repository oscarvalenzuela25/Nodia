import EditorialAlert from "../EditorialAlert";

export default function DialogError({ message }: { message?: string }) {
  return message ? <EditorialAlert severity="error" sx={{ flexBasis: "100%" }}>{message}</EditorialAlert> : null;
}
