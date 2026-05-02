import React from 'react';

export interface FileUploadZoneProps {
  accept: string;
  maxSize: number; // MB
  multiple?: boolean;
  onUpload: (files: FileList) => Promise<void> | void;
  className?: string;
  children?: React.ReactNode;
}

type DragState = 'idle' | 'active' | 'reject';

export const FileUploadZone: React.FC<FileUploadZoneProps> = ({
  accept,
  maxSize,
  multiple = false,
  onUpload,
  className,
  children,
}) => {
  const [dragState, setDragState] = React.useState<DragState>('idle');
  const [error, setError] = React.useState<string | null>(null);
  const [previews, setPreviews] = React.useState<Array<{ url: string; name: string; type: string; size: number }>>([]);
  const [isUploading, setIsUploading] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  // Reset helper if parent needs to programmatically clear state in future

  const isAcceptableType = (file: File) => {
    if (!accept) return true;
    const tokens = accept.split(',').map((t) => t.trim());
    return tokens.some((token) => {
      if (token.endsWith('/*')) {
        const prefix = token.replace('/*', '');
        return file.type.startsWith(prefix);
      }
      if (token.startsWith('.')) {
        return file.name.toLowerCase().endsWith(token.toLowerCase());
      }
      return file.type === token;
    });
  };

  const validateFiles = (files: FileList): { valid: boolean; error?: string } => {
    const maxBytes = maxSize * 1024 * 1024;
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      if (!isAcceptableType(file)) {
        return { valid: false, error: 'Unsupported file type' };
      }
      if (file.size > maxBytes) {
        return { valid: false, error: `File exceeds ${maxSize}MB` };
      }
    }
    return { valid: true };
  };

  const createPreviews = (files: FileList) => {
    const next: Array<{ url: string; name: string; type: string; size: number }> = [];
    Array.from(files).forEach((file) => {
      if (file.type.startsWith('image/')) {
        next.push({ url: URL.createObjectURL(file), name: file.name, type: file.type, size: file.size });
      } else {
        next.push({ url: '', name: file.name, type: file.type, size: file.size });
      }
    });
    setPreviews(next);
  };

  const handleFiles = async (files: FileList) => {
    setError(null);
    const { valid, error: err } = validateFiles(files);
    if (!valid) {
      setError(err || 'Invalid files');
      setDragState('reject');
      setTimeout(() => setDragState('idle'), 1200);
      return;
    }
    createPreviews(files);
    try {
      setIsUploading(true);
      // Indeterminate-to-determinate hybrid progress while awaiting parent Promise
      setProgress(10);
      const p = onUpload(files);
      const promiseCandidate = p as unknown;
      if (promiseCandidate && typeof (promiseCandidate as { then?: unknown }).then === 'function') {
        // Simulate progress while uploading (parent may not report progress)
        let tick = 10;
        const id = setInterval(() => {
          tick = Math.min(95, tick + Math.random() * 10);
          setProgress(tick);
        }, 300);
        await p;
        clearInterval(id);
      }
      setProgress(100);
    } catch (e: unknown) {
      setError((e as Error | null)?.message || 'Upload failed');
    } finally {
      setTimeout(() => {
        setIsUploading(false);
        setProgress(0);
      }, 500);
    }
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragState('idle');
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;
    if (!multiple && files.length > 1) {
      setError('Only one file allowed');
      return;
    }
    void handleFiles(files);
  };

  const onDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragState('active');
  };

  const onDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragState('idle');
  };

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (!multiple && files.length > 1) {
      setError('Only one file allowed');
      return;
    }
    await handleFiles(files);
  };

  const isActive = dragState === 'active';
  const isReject = dragState === 'reject';

  return (
    <div className={className}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        className={`relative w-full rounded-2xl border-2 border-dashed transition-all duration-300 min-h-[140px] flex flex-col items-center justify-center text-center cursor-pointer select-none backdrop-blur-md glass-element ${
          isActive ? 'border-brown-500 bg-white/20 dark:bg-black/20' : 'border-brown-300/70 dark:border-brown-600/70 bg-white/10 dark:bg-black/10'
        } ${isReject ? 'border-red-500' : ''}`}
        aria-label="Upload files"
      >
        {children || (
          <div className="p-4">
            <div className="mx-auto mb-2 w-12 h-12 rounded-xl bg-brown-500/10 text-brown-600 dark:text-brown-300 flex items-center justify-center">
              {/* Simple camera/file icon using emoji or fallback; project uses custom Icon elsewhere */}
              <span className="text-xl">⬆️</span>
            </div>
            <p className="text-sm text-brown-900 dark:text-white font-medium">
              Drag & drop or click to browse
            </p>
            <p className="text-xs mt-1 text-brown-700 dark:text-brown-200">
              Accepted: {accept || 'any'} • Max {maxSize}MB
            </p>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={onChange}
          className="hidden"
        />

        {isUploading && (
          <div className="absolute inset-x-0 bottom-0 h-1 rounded-b-2xl overflow-hidden">
            <div
              className="h-full bg-brown-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
      </div>

      {/* Previews */}
      {previews.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {previews.map((p, idx) => (
            <div key={`${p.name}-${idx}`} className="relative rounded-xl overflow-hidden border border-brown-200 dark:border-brown-700 glass-transition">
              {p.url ? (

                <img src={p.url} alt={p.name} className="w-full h-24 object-cover" />
              ) : (
                <div className="h-24 flex items-center justify-center text-xs text-brown-700 dark:text-brown-300">
                  {p.name}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-2 rounded-lg px-3 py-2 text-sm bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20">
          {error}
        </div>
      )}

    </div>
  );
};

export default FileUploadZone;


