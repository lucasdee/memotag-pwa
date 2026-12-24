import { vi } from 'vitest';

/**
 * Collects the files the app saves through a link to a blob, which jsdom can't do: call it before
 * the download, and what it returns for each file's name and text so far.
 */
export const captureDownloads = () => {
  const files: { name: string; blob: Blob }[] = [];
  let blob: Blob;
  URL.createObjectURL = (object) => {
    blob = object as Blob;
    return 'blob:download';
  };
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    files.push({ name: this.download, blob });
  });
  return () =>
    Promise.all(files.map(async (file) => ({ name: file.name, text: await file.blob.text() })));
};
