import * as Ariakit from "@ariakit/solid";
import "./style.css";

export default function Example() {
  return (
    <Ariakit.MenuProvider defaultValues={{ sort: "popular" }}>
      <Ariakit.MenuButton class="button">
        Sort
        <Ariakit.MenuButtonArrow />
      </Ariakit.MenuButton>
      <Ariakit.Menu gutter={8} class="menu">
        <Ariakit.MenuItemRadio name="sort" value="popular" class="menu-item">
          <Ariakit.MenuItemCheck />
          Popular
        </Ariakit.MenuItemRadio>
        <Ariakit.MenuItemRadio name="sort" value="newest" class="menu-item">
          <Ariakit.MenuItemCheck />
          Newest
        </Ariakit.MenuItemRadio>
        <Ariakit.MenuItemRadio name="sort" value="oldest" class="menu-item">
          <Ariakit.MenuItemCheck />
          Oldest
        </Ariakit.MenuItemRadio>
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}
