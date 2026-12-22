import { useCallback, useEffect, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, CheckCircle2 } from 'lucide-react';

interface FileUploaderProps {
  accept: Record<string, string[]>;
  onFileSelect: (file: File) => void;
  currentFile?: File | null;
  previewUrl?: string;
  id?: string;
}

export default function FileUploader({ accept, onFileSelect, currentFile, previewUrl, id }: FileUploaderProps) {
  const [preview, setPreview] = useState<string | null>(previewUrl || null);
  useEffect(() => {
    if (!currentFile) return setPreview(previewUrl || null); // cleared (form reset): back to the saved file
    if (!currentFile.type.startsWith('image/')) return setPreview(null);
    const url = URL.createObjectURL(currentFile);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [currentFile, previewUrl]);

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) {
        const file = acceptedFiles[0];
        onFileSelect(file);

        if (file.type.startsWith('image/')) {
          setPreview(URL.createObjectURL(file));
        } else {
          setPreview(null);
        }
      }
    },
    [onFileSelect],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    maxFiles: 1,
  });

  return (
    <div
      {...getRootProps()}
      id={id}
      className={`relative border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
        ${isDragActive
          ? 'border-primary bg-primary/5'
          : 'border-border hover:border-primary/50 hover:bg-muted/50'
        }`}
    >
      <input {...getInputProps()} />

      {preview ? (
        <div className="space-y-3">
          <img src={preview} alt="Preview" className="w-24 h-24 object-cover rounded-md mx-auto shadow-sm" />
          <p className="text-sm text-muted-foreground truncate">{currentFile?.name || 'Uploaded'}</p>
        </div>
      ) : currentFile ? (
        <div className="space-y-2 flex flex-col items-center justify-center">
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 text-primary" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-foreground truncate max-w-[200px] mx-auto">{currentFile.name}</p>
            <p className="text-xs text-muted-foreground">{(currentFile.size / 1024 / 1024).toFixed(2)} MB</p>
          </div>
        </div>
      ) : (
        <div className="space-y-2 flex flex-col items-center justify-center">
          <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center">
            <UploadCloud className="w-6 h-6 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-foreground">
            {isDragActive ? 'Drop the file here' : 'Drag & drop or click to upload'}
          </p>
          <p className="text-xs text-muted-foreground">
            {Object.values(accept)
              .flat()
              .join(', ')}
          </p>
        </div>
      )}
    </div>
  );
}
