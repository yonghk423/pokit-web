// Separate web build settings. Set LIBRARY_SAVE to 0 to hide saving in the app.
export const showStoreLinks = process.env.NEXT_PUBLIC_VILLAGE_STORE_LINKS === "1";
export const allowLibrarySave = process.env.NEXT_PUBLIC_VILLAGE_LIBRARY_SAVE !== "0";
