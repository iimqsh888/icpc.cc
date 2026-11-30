const button = document.querySelector('#copy-agent-prompt');
const promptText = document.querySelector('#agent-prompt-text');
const status = document.querySelector('#copy-agent-status');

if (button && promptText && status) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(promptText.value);
      status.textContent = button.dataset.success;
    } catch {
      promptText.focus();
      promptText.select();
      status.textContent = button.dataset.failure;
    }
  });
}
