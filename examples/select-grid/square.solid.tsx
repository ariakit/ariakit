interface IconProps {
  value: string;
}

export default function Square(props: IconProps) {
  return (
    <div class="icon">
      <div class="icon-row">
        <div class="icon-item" data-active={props.value === "Top Left"} />
        <div class="icon-item" data-active={props.value === "Top Center"} />
        <div class="icon-item" data-active={props.value === "Top Right"} />
      </div>
      <div class="icon-row">
        <div class="icon-item" data-active={props.value === "Center Left"} />
        <div class="icon-item" data-active={props.value === "Center"} />
        <div class="icon-item" data-active={props.value === "Center Right"} />
      </div>
      <div class="icon-row">
        <div class="icon-item" data-active={props.value === "Bottom Left"} />
        <div class="icon-item" data-active={props.value === "Bottom Center"} />
        <div class="icon-item" data-active={props.value === "Bottom Right"} />
      </div>
    </div>
  );
}
