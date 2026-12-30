import { useState } from "react";
import { Avatar, Box, type AvatarProps } from "@mui/material";
import ImageOutlined from "@mui/icons-material/ImageOutlined";
import { useProductPhotoRef } from "../../infrastructure/useProductPhotoRef";

export default function ProductPhotoAvatar({ localPhoto, ...props }: AvatarProps & { localPhoto?: Blob }) {
  const [failedPhoto, setFailedPhoto] = useState<Blob>();
  const photo = localPhoto === failedPhoto ? undefined : localPhoto;
  const localRef = useProductPhotoRef(photo);

  return <Avatar {...props} src={photo ? undefined : props.src}>
    {photo ? <Box component="img" ref={localRef} alt="" loading="lazy" decoding="async"
      sx={{ width: "100%", height: "100%", objectFit: "cover" }} onError={() => setFailedPhoto(photo)} /> : <ImageOutlined />}
  </Avatar>;
}
