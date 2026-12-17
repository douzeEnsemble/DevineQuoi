// Typographie française : l'espace avant « ? ! ; : » ne se coupe pas, pour que le signe ne tombe pas seul en début de ligne.
export function fr(text: string): string {
  return text.replace(/ ([?!;:])/g, (_, sign: string) => `${sign === ":" ? " " : " "}${sign}`);
}
