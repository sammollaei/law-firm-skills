/**
 * Shared notice text. Kept out of index.js because the Workers runtime only
 * accepts handlers as exports of the Worker's main module: a string export
 * there stops `wrangler dev` from starting.
 * Published by Sam Mollaei. MIT License.
 */

export const REVIEW_NOTICE =
  "Output is AI-generated and is not legal advice. A licensed attorney must review it before anyone relies on it.";

export const PUBLISHER_LINE =
  "Published by Sam Mollaei. Law Firm Skills is not a law firm and doesn't provide legal services.";
