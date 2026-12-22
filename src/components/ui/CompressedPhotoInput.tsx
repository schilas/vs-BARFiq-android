// We compress every chosen photo to <=1200px WebP/JPEG on-device before showing a preview or saving.
import { useState } from 'react';
import { Camera } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { compressImageFile, type CompressedImageResult } from '../../lib/imageCompression';

interface CompressedPhotoInputProps {
  id: string;
  label?: string;
  onCompressed: (result: CompressedImageResult) => void;
}

export function CompressedPhotoInput({ id, label, onCompressed }: CompressedPhotoInputProps) {
  const { t } = useTranslation();
  const [receipt, setReceipt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await compressImageFile(file, { maxDimensionPx: 1200, quality: 0.8 });
      const kb = Math.max(1, Math.round(result.compressedBytes / 1024));
      const saved =
        result.originalBytes > 0
          ? Math.max(0, Math.round((1 - result.compressedBytes / result.originalBytes) * 100))
          : 0;
      setReceipt(
        t('photo.compressedReceipt', {
          width: result.width,
          height: result.height,
          kb,
          saved,
        }),
      );
      onCompressed(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chyba komprese obrázku.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="inline-flex items-center gap-1.5 text-sm font-medium">
        <Camera size={16} aria-hidden="true" />
        <span>{label ?? t('photo.uploadLabel')}</span>
      </label>
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        onChange={handleFileChange}
        className="aura-input"
      />
      {receipt && (
        <p className="m-0 text-xs" style={{ color: 'var(--text-accent)' }} role="status">
          {receipt}
        </p>
      )}
      {error && (
        <p className="m-0 text-xs" style={{ color: 'var(--text-danger)' }} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
