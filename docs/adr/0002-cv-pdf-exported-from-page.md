# The CV is a page, exported to a committed PDF

The CV is a print-designed page at `/cv/`, rendered from the same content as the simple page. A development script exports it to `cv.pdf` with headless Chrome, and the generated file lives in the repo so visitors get a one-click download. We rejected a hand-maintained PDF (drifts from the content) and print-to-PDF only (no real download). The cost: after any content change, rerun the export before handing the change over for review.
