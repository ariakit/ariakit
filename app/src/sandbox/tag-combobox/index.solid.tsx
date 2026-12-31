import { matchSorter } from "match-sorter";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { Tag, TagField, TagInput, TagList, TagOption } from "./tag.solid.tsx";
import { users as defaultUsers, getAvatar } from "./users.ts";

export default function Example() {
  const [users, setUsers] = createSignal(defaultUsers);
  const firstUser = defaultUsers[0];
  const [invitees, setInvitees] = createSignal(
    firstUser ? [firstUser.email] : [],
  );
  const [value, setValue] = createSignal("");
  const [searchTerm, setSearchTerm] = createSignal("");

  // Defer filtering until the input and keyboard interaction have settled. A
  // synchronous createDeferred would publish the next list immediately.
  createEffect(value, (text) => {
    const frame = requestAnimationFrame(() => setSearchTerm(text));
    return () => cancelAnimationFrame(frame);
  });

  const addEmails = (emails: string[]) => {
    setUsers((users) => {
      const currentEmails = new Set(users.map((user) => user.email));
      const newUsers = emails
        .filter((email) => !currentEmails.has(email))
        .map((email) => ({ name: email, email }));
      return newUsers.length ? [...newUsers, ...users] : users;
    });
  };

  const isCustomEmail = (email: string) => {
    if (users().some((user) => user.email === email)) return false;
    return /^\S+@\S+$/.test(email);
  };

  const getUserName = (email: string) => {
    return users().find((user) => user.email === email)?.name ?? email;
  };

  const matches = createMemo(() => {
    const results = matchSorter(users(), searchTerm(), {
      keys: ["name", "email"],
    });
    return results.slice(0, 10);
  });

  return (
    <div class="wrapper">
      <TagField
        label="Invitees"
        value={value()}
        setValue={setValue}
        values={invitees()}
        setValues={(values) => {
          setInvitees(values);
          addEmails(values);
        }}
      >
        <TagList>
          <For each={invitees()}>
            {(email) => (
              <Tag value={email}>
                <img src={getAvatar(email)} alt="" class="ak-tag-avatar" />
                <span class="ak-tag-name">{getUserName(email)}</span>
              </Tag>
            )}
          </For>
        </TagList>
        <TagInput delimiter={null}>
          <Show when={isCustomEmail(value())}>
            <TagOption value={value()}>
              <img src={getAvatar(value())} alt="" class="ak-tag-avatar" />
              <span class="ak-tag-name">Add &quot;{value()}&quot;</span>
            </TagOption>
          </Show>
          <For each={matches()}>
            {(user) => (
              <TagOption value={user.email}>
                <img src={getAvatar(user.email)} alt="" class="ak-tag-avatar" />
                <span class="ak-tag-name">{user.name}</span>{" "}
                <span class="ak-tag-email">{user.email}</span>
              </TagOption>
            )}
          </For>
        </TagInput>
      </TagField>
    </div>
  );
}
