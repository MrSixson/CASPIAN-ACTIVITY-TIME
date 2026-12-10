export interface CompressedImageProof {
  fileName: string;
  mimeType: string;
  imageDataUrl: string;
}

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_INPUT_BYTES = 12 * 1024 * 1024;
const MAX_DATA_URL_LENGTH = 450_000;

export async function compressImageToDataUrl(file: File): Promise<CompressedImageProof> {
  const normalizedType = file.type.toLowerCase() === 'image/jpg' ? 'image/jpeg' : file.type.toLowerCase();
  const isAllowedByExt = /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!ALLOWED_IMAGE_TYPES.includes(normalizedType) && !isAllowedByExt) {
    throw new Error('فقط فایل تصویری (PNG، JPG یا WEBP) از محیط TeamSpeak مجاز است.');
  }
  if (file.size === 0) {
    throw new Error('فایل انتخاب‌شده خالی است.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('حجم تصویر نباید بیشتر از ۱۲ مگابایت باشد.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('خطا در خواندن فایل تصویر مدرک TeamSpeak.'));
    reader.readAsDataURL(file);
  });

  if (rawDataUrl.length <= MAX_DATA_URL_LENGTH && rawDataUrl.startsWith('data:image/')) {
    return {
      fileName: file.name.slice(0, 180),
      mimeType: normalizedType || 'image/jpeg',
      imageDataUrl: rawDataUrl,
    };
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('فایل انتخاب‌شده یک تصویر معتبر نیست.'));
    image.src = rawDataUrl;
  });

  const maxSide = 1280;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxSide || height > maxSide) {
    if (width >= height) {
      height = Math.round((height * maxSide) / width);
      width = maxSide;
    } else {
      width = Math.round((width * maxSide) / height);
      height = maxSide;
    }
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('مرورگر امکان پردازش تصویر را ندارد.');
  }

  let scale = 1;
  let resultUrl = '';
  for (let attempt = 0; attempt < 5; attempt++) {
    const w = Math.max(320, Math.round(width * scale));
    const h = Math.max(180, Math.round(height * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    for (const quality of [0.82, 0.68, 0.54, 0.42]) {
      resultUrl = canvas.toDataURL('image/jpeg', quality);
      if (resultUrl.length <= MAX_DATA_URL_LENGTH) {
        return {
          fileName: file.name.slice(0, 180),
          mimeType: 'image/jpeg',
          imageDataUrl: resultUrl,
        };
      }
    }
    scale *= 0.78;
  }

  throw new Error('حجم تصویر پس از فشرده‌سازی هنوز بیش از حد مجاز است. لطفاً اسکرین‌شات با ابعاد کوچک‌تر انتخاب کنید.');
}
