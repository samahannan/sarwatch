"use client";

// Same page as the root error boundary. This boundary sits below the marketing layout, so an
// error in the page keeps the marketing header and footer instead of falling through to the root
// boundary, which would replace the whole layout.
export { default } from "../error";
