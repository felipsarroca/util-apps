// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { parseDriveListUrl } from '../src/core/driveUrl';

describe('parseDriveListUrl', () => {
  it('reconeix carpetes i vistes de llista', () => {
    expect(parseDriveListUrl('https://drive.google.com/drive/folders/1AbC_d-9')).toEqual({ userPrefix: '', listId: '1AbC_d-9' });
    expect(parseDriveListUrl('https://drive.google.com/drive/u/1/folders/XYZ123?usp=sharing')).toEqual({ userPrefix: 'u/1', listId: 'XYZ123' });
    expect(parseDriveListUrl('https://drive.google.com/drive/my-drive')?.listId).toBe('my-drive');
    expect(parseDriveListUrl('https://drive.google.com/drive/u/0/shared-with-me')?.listId).toBe('shared-with-me');
  });
  it('descarta el que no és una llista de Drive', () => {
    expect(parseDriveListUrl('https://drive.google.com/file/d/abc/view')).toBeNull();
    expect(parseDriveListUrl('https://docs.google.com/document/d/abc/edit')).toBeNull();
    expect(parseDriveListUrl(undefined)).toBeNull();
  });
});
