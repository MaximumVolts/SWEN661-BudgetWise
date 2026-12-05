import type { StatementFile } from '../../../src/models/statement';
import type { StatementSaver } from '../../../src/repositories/statementSaver';

/**
 * Saves statements the browser way: a CSV is downloaded; a PDF opens the print dialog on the
 * statement's HTML, where "Save as PDF" is the destination (browsers can't write PDFs themselves).
 */
export class BrowserStatementSaver implements StatementSaver {
  async save(file: StatementFile): Promise<boolean> {
    if (file.format === 'pdf') return printHtml(file.content, file.fileName);
    const url = URL.createObjectURL(new Blob([file.content], { type: file.mimeType }));
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = file.fileName;
      link.rel = 'noopener';
      document.body.append(link);
      link.click();
      link.remove();
    } finally {
      // Give the download a moment to start before the file goes.
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
    return true;
  }
}

/** Prints [html] from a hidden frame; [title] is the suggested PDF name. */
function printHtml(html: string, title: string): Promise<boolean> {
  return new Promise((resolve) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0;visibility:hidden';
    // The statement is HTML the app built from the user's own data; scripts never run in it.
    frame.sandbox.add('allow-modals', 'allow-same-origin');
    frame.srcdoc = html;
    frame.onload = () => {
      const win = frame.contentWindow;
      if (!win) {
        frame.remove();
        return resolve(false);
      }
      win.document.title = title.replace(/\.pdf$/i, '');
      win.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 0), { once: true });
      win.focus();
      win.print();
      resolve(true);
    };
    document.body.append(frame);
  });
}
