import { useId, useState, type ComponentPropsWithoutRef } from "react";
import { ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@mui/material";
import CropPortraitOutlined from "@mui/icons-material/CropPortraitOutlined";
import DeleteOutlineOutlined from "@mui/icons-material/DeleteOutlineOutlined";
import ImageNotSupportedOutlined from "@mui/icons-material/ImageNotSupportedOutlined";
import ViewListOutlined from "@mui/icons-material/ViewListOutlined";
import ViewModuleOutlined from "@mui/icons-material/ViewModuleOutlined";
import { useTranslation } from "react-i18next";
import type { FlashcardDeck } from "../../infrastructure/flashcards";
import { FlashcardLibraryMark } from "./FlashcardDeckTree";
import {
  CollectionAction, CollectionActionSlot, CollectionButton, CollectionCell, CollectionItems,
  CollectionRowMark, CollectionRowText, CollectionSnippet, type FlashcardCollectionView,
} from "./FlashcardCollectionStyles";

export type { FlashcardCollectionView } from "./FlashcardCollectionStyles";

export function FlashcardCollectionItems(props: ComponentPropsWithoutRef<"ul"> & { mode: FlashcardCollectionView }) {
  return <CollectionItems {...props} role="list" />;
}

type ViewToggleProps = {
  value: FlashcardCollectionView;
  disabled: boolean;
  onChange: (value: FlashcardCollectionView) => void;
};

export function FlashcardCollectionViewToggle({ value, disabled, onChange }: ViewToggleProps) {
  const { t } = useTranslation();
  return <ToggleButtonGroup exclusive size="small" value={value} disabled={disabled}
    aria-label={t("teacher:flashcards.view_mode")}
    onChange={(_, view: FlashcardCollectionView | null) => { if (view) onChange(view); }}
    sx={{
      alignSelf: "flex-start", flexWrap: "wrap",
      "& .MuiToggleButton-root": { minHeight: 44, gap: 0.5, px: 1.25, textTransform: "none" },
      "& .MuiToggleButton-root.Mui-selected": { color: "text.primary" },
    }}>
    <ToggleButton value="list"><ViewListOutlined fontSize="small" />{t("teacher:flashcards.view_list")}</ToggleButton>
    <ToggleButton value="grid"><ViewModuleOutlined fontSize="small" />{t("teacher:flashcards.view_grid")}</ToggleButton>
  </ToggleButtonGroup>;
}

type DeckProps = {
  deck: FlashcardDeck;
  mode: FlashcardCollectionView;
  busy: boolean;
  onSelect: () => void;
  onDelete: () => void;
};

export function FlashcardCollectionDeck({ deck, mode, busy, onSelect, onDelete }: DeckProps) {
  const { t } = useTranslation();
  const count = t("teacher:flashcards.card_count", { count: deck.card_count });
  const removeLabel = t("teacher:flashcard_sets.delete_deck_label", { title: deck.title });
  return <CollectionCell>
    <CollectionButton mode={mode} variant="outlined" type="button" disabled={busy} onClick={onSelect}>
      <FlashcardLibraryMark kind="deck" />
      <CollectionRowText>
        <Typography component={CollectionSnippet} variant="subtitle2">{deck.title}</Typography>
        <Typography component="span" variant="caption" color="text.secondary">{count}</Typography>
        {deck.category && <Typography component={CollectionSnippet} variant="caption" color="text.secondary">{deck.category}</Typography>}
      </CollectionRowText>
    </CollectionButton>
    <Tooltip title={removeLabel}>
      <CollectionActionSlot mode={mode}>
        <CollectionAction type="button" aria-label={removeLabel} disabled={busy}
          onClick={onDelete} sx={{ "&:hover, &.Mui-focusVisible": { color: "error.main" } }}>
          <DeleteOutlineOutlined fontSize="small" />
        </CollectionAction>
      </CollectionActionSlot>
    </Tooltip>
  </CollectionCell>;
}

type CardFaceProps = {
  mode: FlashcardCollectionView;
  question: string;
  source?: string;
  hasImage: boolean;
  imageSrc: string | null;
  busy: boolean;
  onOpen: () => void;
};

export function FlashcardCollectionFace({
  mode, question, source, hasImage, imageSrc, busy, onOpen,
}: CardFaceProps) {
  const { t } = useTranslation();
  const id = useId();
  const titleId = id + "-question";
  const answerId = id + "-answer";
  const sourceId = id + "-source";
  return <CollectionButton mode={mode} variant="outlined" type="button" disabled={busy}
    aria-labelledby={titleId + " " + answerId} aria-describedby={source ? sourceId : undefined} onClick={onOpen}>
    <CollectionRowMark aria-hidden="true">
      <CollectionArtwork key={imageSrc ?? undefined} hasImage={hasImage} src={imageSrc} />
    </CollectionRowMark>
    <CollectionRowText>
      <Typography id={titleId} component={CollectionSnippet} variant="subtitle2">{question}</Typography>
      {source && <Typography id={sourceId} component={CollectionSnippet} variant="caption" color="text.secondary">{source}</Typography>}
      <Typography id={answerId} component="span" variant="caption" color="primary.main" sx={{ mt: 0.5 }}>
        {t("teacher:flashcards.view_answer")}
      </Typography>
    </CollectionRowText>
  </CollectionButton>;
}

function CollectionArtwork({ src, hasImage }: { src: string | null; hasImage: boolean }) {
  const [unavailable, setUnavailable] = useState(false);
  if (src && !unavailable) return <img src={src} alt="" decoding="async" loading="lazy" onError={() => setUnavailable(true)} />;
  return unavailable && hasImage ? <ImageNotSupportedOutlined /> : <CropPortraitOutlined />;
}
