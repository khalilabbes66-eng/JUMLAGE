import { createHash } from 'node:crypto';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve } from 'node:path';
import sharp from 'sharp';

export const publicationMediaPrefix = '/media/publications/';
const stagingPrefix = '/src/assets/editorial/';
const maxImageBytes = 5 * 1024 * 1024;
const maxPdfBytes = 10 * 1024 * 1024;
const maxPixels = 32_000_000;
const imageFormats = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp' } as const;
const segment = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,127}$/u;

type AssetKind = 'image' | 'pdf';
type StagedAsset = { source: string; digest: string };
export type OutputAsset = StagedAsset & ({ file: string; width: number; type: 'image/webp' } | { file: string; type: 'application/pdf' });

function stagedPath(value: string) {
	const path = value.startsWith('/') ? value : '/' + value;
	const segments = path.startsWith(stagingPrefix) ? path.slice(stagingPrefix.length).split('/') : [];
	if (!segments.length || segments.some(part => !segment.test(part) || /[. ]$/u.test(part))) {
		throw new Error('Publication assets must use repository paths below /src/assets/editorial/.');
	}
	return segments;
}

function inside(parent: string, file: string) {
	const within = relative(parent, file);
	return within !== '' && !isAbsolute(within) && within.split(/[\\/]/u)[0] !== '..';
}

function digestOf(bytes: Buffer) {
	return createHash('sha256').update(bytes).digest('hex');
}

async function readStaged(source: string, kind: AssetKind, root = process.cwd()) {
	const parts = stagedPath(source);
	const repository = await realpath(root);
	const staging = resolve(repository, 'src', 'assets', 'editorial');
	const file = resolve(staging, ...parts);
	const maxBytes = kind === 'image' ? maxImageBytes : maxPdfBytes;
	const info = await lstat(file);
	if (!info.isFile() || info.size === 0 || info.size > maxBytes || !inside(staging, await realpath(file))) {
		throw new Error(`Publication ${kind} is outside the staging folder or exceeds ${maxBytes / 1024 / 1024} MB.`);
	}
	const bytes = await readFile(file);
	if (bytes.length === 0 || bytes.length > maxBytes) throw new Error('Publication asset size changed while being read.');
	return { bytes, extension: extname(parts[parts.length - 1]).toLowerCase(), digest: digestOf(bytes) };
}

function openImage(bytes: Buffer) {
	return sharp(bytes, { failOn: 'warning', limitInputPixels: maxPixels });
}

export async function preparePublicationImage(source: string, root?: string) {
	const { bytes, extension, digest } = await readStaged(source, 'image', root);
	const expected = imageFormats[extension as keyof typeof imageFormats];
	if (!expected) throw new Error('Publication photographs must be JPEG, PNG or WebP.');
	const metadata = await openImage(bytes).metadata();
	if (metadata.format !== expected || (metadata.pages ?? 1) !== 1) throw new Error('Publication photograph type or frame count is invalid.');
	const { width, height } = metadata.autoOrient;
	if (!width || !height || width > 8192 || height > 8192 || width * height > maxPixels) throw new Error('Publication photograph dimensions exceed the allowed limits.');
	const widths = [...new Set([320, 640, 960, 1280].map(size => Math.min(size, width)))];
	const outputs = widths.map((width): OutputAsset => ({
		file: `${digest}-${width}.webp`, source, digest, width, type: 'image/webp',
	}));
	return { width, height, widths, outputs };
}

export async function preparePublicationPdf(source: string, root?: string): Promise<OutputAsset> {
	const { bytes, extension, digest } = await readStaged(source, 'pdf', root);
	const header = bytes.subarray(0, 12).toString('latin1');
	const trailer = bytes.subarray(-1024).toString('latin1');
	if (extension !== '.pdf' || !/^%PDF-[12]\.\d[\r\n]/u.test(header) || !/%%EOF[\t\n\r\f ]*$/u.test(trailer)) {
		throw new Error('Publication attachments must be PDF files.');
	}
	return { file: `${digest}.pdf`, source, digest, type: 'application/pdf' };
}

export async function renderPublicationAsset(asset: OutputAsset, root?: string) {
	const isPdf = asset.type === 'application/pdf';
	const { bytes, digest } = await readStaged(asset.source, isPdf ? 'pdf' : 'image', root);
	if (digest !== asset.digest) throw new Error('Publication asset changed during the build. Rebuild from a stable checkout.');
	if (isPdf) return bytes;
	return openImage(bytes).autoOrient().resize({ width: asset.width, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
}
