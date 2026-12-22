// The web preview: a file input.
export function pickText(): Promise<string | null> {
  return new Promise((done) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,text/csv';
    input.onchange = () => (input.files?.[0] ? void input.files[0].text().then(done) : done(null));
    input.click();
  });
}
