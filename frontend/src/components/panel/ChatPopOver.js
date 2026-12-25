import {
  Box,
  Popover,
  TextField,
  Typography,
  FormControl,
} from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import themes from "../../theme";
import useSocket from "../../hooks/useSocket";
import { channels } from "../../hooks/socketEvents";
import { api, useGetPanelChatsQuery } from "../../services/api";

export default function ChatPopOver(props) {
  const theme = useSelector((state) => state.theme.theme);
  const user = useSelector((state) => state.user.username);
  const dispatch = useDispatch();
  const { data: chats = [] } = useGetPanelChatsQuery(props.panel, {
    skip: !props.panel,
  });
  const send = useSocket(channels.chat(props.panel), () => {
    dispatch(api.util.invalidateTags([{ type: "PanelChat", id: props.panel }]));
  });
  const handleClose = () => {
    props.setAnchorEl(null);
  };
  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm();
  const open = Boolean(props.anchorEl);
  const onSubmit = (data) => {
    console.log(data);
    let final_data = { ...data, sender: user, panel: props.panel };
    console.log(final_data);
    send(final_data);
    reset();
  };
  return (
    <Popover
      id="ChatPopOver"
      open={open}
      anchorEl={props.anchorEl}
      onClose={handleClose}
      anchorOrigin={{
        vertical: "top",
        horizontal: "left",
      }}
    >
      <Box sx={{ width: "30rem", minHeight: "55rem" }}>
        <Box
          sx={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column-reverse",
            padding: "1rem",
          }}
        >
          {chats.map((chat, id) => {
            return (
              <Box sx={{ marginBottom: "1rem" }}>
                <Box
                  component="span"
                  sx={{
                    backgroundColor: themes[theme].secondary.main,
                    padding: "0rem 1rem",
                    display: "inline-block",
                    borderRadius: "10px",
                  }}
                >
                  <Typography
                    variant="body1"
                    sx={{
                      color: themes[theme].secondary.contrastText,
                      marginBottom: "0.25rem",
                      fontWeight: "bold",
                    }}
                  >
                    {chat.sender.name}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ color: themes[theme].secondary.contrastText }}
                  >
                    {chat.message}
                  </Typography>
                </Box>
              </Box>
            );
          })}
        </Box>
        <Box sx={{ position: "absolute", bottom: "0.5rem" }}>
          <form onSubmit={handleSubmit(onSubmit)}>
            <Controller
              name="message"
              control={control}
              label="Message"
              render={({ field }) => (
                <FormControl>
                  <TextField
                    {...field}
                    multiline
                    labelId="Message"
                    label="Message"
                    size="large"
                    color="secondary"
                    sx={{
                      input: { color: "primary.contrastText" },
                      width: "20rem",
                      margin: "1.5rem",
                    }}
                    slotProps={{
                      input: {
                        style: { color: themes[theme].primary.contrastText },
                      },

                      inputLabel: {
                        style: { color: themes[theme].secondary.main },
                      },
                    }}
                  ></TextField>
                </FormControl>
              )}
            />

            <input
              type="submit"
              value="send"
              style={{
                backgroundColor: themes[theme].secondary.main,
                margin: "1.5rem 0rem",
              }}
            />
          </form>
        </Box>
      </Box>
    </Popover>
  );
}
