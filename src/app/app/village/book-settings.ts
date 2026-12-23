// Opt in independently at web build time. No native release is required.
export const showStoreLinks = process.env.NEXT_PUBLIC_VILLAGE_STORE_LINKS === "1";
export const allowLibrarySave = process.env.NEXT_PUBLIC_VILLAGE_LIBRARY_SAVE === "1";
