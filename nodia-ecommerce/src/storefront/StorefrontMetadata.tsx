import type { CatalogImage } from "./catalog-contract";

interface MetadataProps {
  host: string;
  path: string;
  title: string;
  description?: string | null;
  noindex?: boolean;
  image?: CatalogImage | null;
}

export function StorefrontMetadata({ host, path, title, description, noindex, image }: MetadataProps) {
  const canonical = "https://" + host + path;

  return (
    <>
      <title>{title}</title>
      <link rel="canonical" href={canonical} />
      <meta property="og:title" content={title} />
      <meta property="og:url" content={canonical} />
      {description && <>
        <meta name="description" content={description} />
        <meta property="og:description" content={description} />
      </>}
      {image && <>
        <meta property="og:image" content={"https://" + host + image.path} />
        <meta property="og:image:alt" content={image.altText} />
      </>}
      {(noindex || host.endsWith(".test")) && <meta name="robots" content="noindex" />}
    </>
  );
}
