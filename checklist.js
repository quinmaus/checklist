"use strict";

const form = document.getElementById("add-task");
const title = document.getElementById("task-title");
const add = document.getElementById("add-button");
const reload = document.getElementById("reload");
const status = document.getElementById("status");
const list = document.getElementById("tasks");
const panel = document.getElementById("checklist");
const signIn = document.getElementById("sign-in");
const signOut = document.getElementById("sign-out");
const signInStatus = document.getElementById("sign-in-status");
const removalPanel = document.getElementById("removal-panel");
const removalsList = document.getElementById("removals");
let busy = false;
let rendered = "";

function setBusy(value) {
  busy = value;
  for (const control of [title, add, reload, ...list.querySelectorAll("input, button"), ...removalsList.querySelectorAll("button")]) {
    control.disabled = value;
  }
}

function render({ tasks, removals = [] }) {
  const revision = JSON.stringify({ tasks, removals });
  if (rendered !== revision) {
    renderTasks(tasks);
    renderRemovals(removals);
    rendered = revision;
  }
  const done = tasks.filter(task => task.done).length;
  status.textContent = tasks.length ? done + " of " + tasks.length + " complete" : "Add a task to start your checklist.";
}

function renderTasks(tasks) {
  list.replaceChildren();
  for (const task of tasks) {
    const row = document.createElement("li");
    row.dataset.id = task.id;
    const label = document.createElement("label");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = task.done;
    check.addEventListener("change", () => {
      check.checked = task.done;
      save(task.done ? "reopen" : "complete", task.id, check, task.id);
    });
    const name = attributedTask(task.title, task.admin ? "Added by an admin" : "Added by you");
    label.append(check, name);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", "Remove " + task.title);
    remove.addEventListener("click", () => save("remove", task.id, remove));
    row.append(label, remove);
    list.append(row);
  }
}

function attributedTask(title, attribution) {
  const name = document.createElement("span");
  name.textContent = title;
  const source = document.createElement("small");
  source.className = "attribution";
  source.textContent = attribution;
  name.append(source);
  return name;
}

function renderRemovals(removals) {
  removalPanel.hidden = panel.hidden || !removals.length;
  removalsList.replaceChildren();
  for (const notice of removals) {
    const row = document.createElement("li");
    const name = attributedTask(notice.title, notice.admin ? "Removed by an admin" : "Removed by you");
    const acknowledge = document.createElement("button");
    acknowledge.type = "button";
    acknowledge.textContent = "Acknowledge";
    acknowledge.setAttribute("aria-label", "Acknowledge removal of " + notice.title);
    acknowledge.addEventListener("click", () => save("acknowledge", notice.id, acknowledge));
    row.append(name, acknowledge);
    removalsList.append(row);
  }
}

function signInError(error) {
  signInStatus.textContent = error.message;
  signInStatus.hidden = false;
  signIn.hidden = false;
  signIn.disabled = false;
}

async function loadTasks() {
  if (busy) return;
  setBusy(true);
  status.textContent = "Loading your checklist…";
  try {
    render(await cmSession.request("list"));
  } catch (error) {
    status.textContent = error.message;
  } finally {
    setBusy(false);
  }
}

async function save(action, value, focus, taskId) {
  setBusy(true);
  status.textContent = "Saving…";
  try {
    const state = await cmSession.request(action, value);
    if (action === "add") title.value = "";
    render(state);
    const row = Array.from(list.children).find(item => item.dataset.id === taskId);
    setBusy(false);
    (row ? row.querySelector("input") : title).focus();
  } catch (error) {
    status.textContent = error.message;
    setBusy(false);
    focus.focus();
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  if (title.value.trim()) save("add", title.value, title);
});
reload.addEventListener("click", loadTasks);
signIn.addEventListener("click", () => {
  signIn.disabled = true;
  cmSession.start().catch(signInError);
});
signOut.addEventListener("click", async () => {
  signOut.disabled = true;
  try {
    await cmSession.request("signout");
  } finally {
    cmSession.clear();
    location.reload();
  }
});

function refreshChecklist() {
  if (document.hidden || panel.hidden || busy) {
    cmSession.request("ping").catch(() => {});
    return;
  }
  const revision = rendered;
  cmSession.request("list").then(state => {
    if (!busy && rendered === revision) render(state);
  }).catch(() => {});
}

cmSession.load().then(session => {
  if (!session) {
    signIn.hidden = false;
    return;
  }
  document.getElementById("account").textContent = "Signed in as " + session.email;
  signOut.hidden = false;
  panel.hidden = false;
  if (session.admin) window.checklistAdmin.enable();
  loadTasks();
  setInterval(refreshChecklist, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshChecklist();
  });
}).catch(signInError);
