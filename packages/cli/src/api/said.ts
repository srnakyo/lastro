/**
 * The person's own words asking the agent for one of their actions ("answer Q-X with …", "unlock REQ-Y"), from
 * --said. With them, the server takes the action as the person's, done by the agent, and audits the words.
 */
let said: string | null = null;

export const setSaid = (words: string | undefined) => {
  said = words?.trim() || null;
};

export const currentSaid = () => said;

/** The header that carries the words; URI-encoded, since headers take no accents. */
export const saidHeader = (): Record<string, string> => (said ? { "x-lastro-said": encodeURIComponent(said) } : {});
