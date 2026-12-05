"use strict";

window.checklistAdmin = (() => {
  const toggle = document.getElementById("admin-toggle");
  const panel = document.getElementById("admin-panel");
  const refresh = document.getElementById("admin-refresh");
  const accounts = document.getElementById("admin-accounts");
  const status = document.getElementById("admin-status");
  const checklist = document.getElementById("admin-checklist");
  const heading = document.getElementById("admin-account");
  const addForm = document.getElementById("admin-add");
  const title = document.getElementById("admin-title");
  const tasks = document.getElementById("admin-tasks");
  let selected = "";

  async function request(action, value, update) {
    const controls = [toggle, ...panel.querySelectorAll("button, input")];
    controls.forEach(control => { control.disabled = true; });
    status.textContent = "Loading…";
    try {
      update(await cmSession.request(action, value));
      status.textContent = "";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      controls.forEach(control => { control.disabled = false; });
    }
  }

  function loadAccounts() {
    request("admin-users", undefined, response => {
      accounts.replaceChildren();
      for (const account of response.accounts) {
        const row = document.createElement("li");
        row.className = "account-row";
        const lastSignIn = new Date(account.lastSignIn).toLocaleString(undefined, {
          dateStyle: "medium", timeStyle: "short"
        });
        const presence = account.active ? "Online" : "Offline";
        const entry = attributedTask(account.email, presence + " · Last signed in " + lastSignIn);
        const open = document.createElement("button");
        open.type = "button";
        open.textContent = "View tasks";
        open.setAttribute("aria-label", "View tasks for " + account.email);
        open.addEventListener("click", () => showAccount(account.email));
        row.append(entry, open);
        accounts.append(row);
      }
    });
  }

  function showAccount(email) {
    request("admin-list", { email }, response => {
      selected = email;
      heading.textContent = email;
      title.value = "";
      checklist.hidden = false;
      render(response.tasks);
    });
  }

  function render(items) {
    tasks.replaceChildren();
    if (!items.length) {
      const empty = document.createElement("li");
      empty.textContent = "No tasks yet.";
      tasks.append(empty);
    }
    for (const task of items) {
      const row = document.createElement("li");
      const source = task.admin ? "Added by an admin" : "Added by the account owner";
      const entry = attributedTask(task.title, source + (task.done ? " · Complete" : ""));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", "Remove " + task.title);
      remove.addEventListener("click", () => {
        request("admin-remove", { email: selected, task: task.id }, response => render(response.tasks));
      });
      row.append(entry, remove);
      tasks.append(row);
    }
  }

  function enable() {
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      const personal = document.getElementById("checklist");
      personal.hidden = !panel.hidden;
      document.getElementById("removal-panel").hidden = !panel.hidden ||
        !document.getElementById("removals").children.length;
      toggle.textContent = panel.hidden ? "Admin view" : "My checklist";
      if (panel.hidden) loadTasks();
      else loadAccounts();
    });
  }

  refresh.addEventListener("click", loadAccounts);
  addForm.addEventListener("submit", event => {
    event.preventDefault();
    const task = title.value.trim();
    if (task) request("admin-add", { email: selected, task }, response => {
      title.value = "";
      render(response.tasks);
      title.focus();
    });
  });

  return { enable };
})();
