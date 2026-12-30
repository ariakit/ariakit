interface IconProps {
  value: string;
}

export default function Square(props: IconProps) {
  return (
    <div>
      <div>
        <div data-active={props.value === "Top Left"} />
        <div data-active={props.value === "Top Center"} />
        <div data-active={props.value === "Top Right"} />
      </div>
      <div>
        <div data-active={props.value === "Center Left"} />
        <div data-active={props.value === "Center"} />
        <div data-active={props.value === "Center Right"} />
      </div>
      <div>
        <div data-active={props.value === "Bottom Left"} />
        <div data-active={props.value === "Bottom Center"} />
        <div data-active={props.value === "Bottom Right"} />
      </div>
    </div>
  );
}
