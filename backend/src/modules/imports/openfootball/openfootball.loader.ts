import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import { appConfig, type AppConfigType } from '@config/app.config.js';
import type { ImportOrigin } from '../import.entities.js';
import type { Dataset } from './datasets.js';

const MAX_BYTES = 5 * 1024 * 1024;

@Injectable()
export class OpenfootballLoader {
  constructor(@Inject(appConfig.KEY) private readonly config: AppConfigType) {}

  async load(dataset: Dataset, origin: ImportOrigin): Promise<string> {
    return origin === 'snapshot' ? this.fromSnapshot(dataset) : this.fromGithub(dataset);
  }

  private async fromSnapshot(dataset: Dataset): Promise<string> {
    const path = join(this.config.openfootball.snapshotDirectory, dataset.file);
    try {
      return await readFile(path, 'utf8');
    } catch {
      throw new Error(`Файл снимка не найден: ${path}`);
    }
  }

  private async fromGithub(dataset: Dataset): Promise<string> {
    const ref = encodeURIComponent(this.config.openfootball.githubRef);
    const url = `https://raw.githubusercontent.com/openfootball/europe/${ref}/${dataset.file}`;
    let response: Response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    } catch {
      throw new Error('GitHub недоступен. Проверьте интернет или выберите локальный снимок');
    }
    if (!response.ok) throw new Error(`GitHub вернул код ${response.status} для ${dataset.file}`);
    const content = await response.text();
    if (content.length > MAX_BYTES) throw new Error(`Файл ${dataset.file} неожиданно большой`);
    return content;
  }
}
