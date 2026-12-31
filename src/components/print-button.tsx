"use client"
import { Button } from "./ui"
/** Opens the browser's print window, where the page can also be saved as a PDF. */
export const PrintButton = () => <Button variant="secondary" onClick={() => window.print()}>Print or save as PDF</Button>
