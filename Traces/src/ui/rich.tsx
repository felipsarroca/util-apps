// SPDX-License-Identifier: AGPL-3.0-or-later
import { Fragment } from 'react';

/** Mostra un text traduït on **paraules** van en negreta. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('**').map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}
