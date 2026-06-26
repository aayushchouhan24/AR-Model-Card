import multer from 'multer';

const storage = multer.memoryStorage();

const fileFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  const allowedMimes = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'model/gltf-binary',
    'application/octet-stream',
  ];

  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported file type: ${file.mimetype}`));
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB max
});

export const experienceUpload = upload.fields([
  { name: 'targetImage', maxCount: 1 },
  { name: 'trackingFile', maxCount: 1 },
  { name: 'modelFile', maxCount: 1 },
  { name: 'thumbnail', maxCount: 1 },
]);
