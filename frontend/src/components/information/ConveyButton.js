import Switch from "@mui/material/Switch";

export default function ConveyButton(props) {
  return (
    <div>
      <Switch
        checked={Boolean(props.checked.value)}
        color="secondary"
        onChange={() => {
          if (props.onToggle) {
            props.onToggle(props.checked.row.id, !props.checked.value);
          }
        }}
      />
    </div>
  );
}
