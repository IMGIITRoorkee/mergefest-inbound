import { useForm, Controller } from "react-hook-form";
import Checkbox from "@mui/material/Checkbox";
import MenuItem from "@mui/material/MenuItem";
import BackendClient from "../../BackendClient";
import { TextField } from "@mui/material";
import getSeasonList from "../../requests/getSeasonList";
import { useDispatch, useSelector } from "react-redux";
import themes from "../../theme";

export default function AddSeasonForm(props) {
  const theme = useSelector((state) => state.theme.theme);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      is_ongoing: true,
      session: new Date().getFullYear(),
      season_type: "designer",
    },
  });
  const dispatch = useDispatch();
  const onSubmit = (data) => {
    BackendClient.post("seasons/", data).then((res) => {
      const handleClose = props.onClose;
      handleClose();
      const request = getSeasonList();
      request(dispatch);
    });
  };
  return (
    <div>
      <form onSubmit={handleSubmit(onSubmit)}>
        <Controller
          name="name"
          control={control}
          rules={{ required: true }}
          render={({ field }) => (
            <TextField
              variant="outlined"
              label="name"
              size="small"
              margin="normal"
              color="secondary"
              sx={{ input: { color: "primary.contrastText" } }}
              {...field}
              slotProps={{
                inputLabel: {
                  style: { color: themes[theme].secondary.main },
                }
              }} />
          )}
        />

        {errors.name && <div className="error">This field is required</div>}
        <br />
        <Controller
          name="session"
          control={control}
          rules={{ required: true }}
          render={({ field }) => (
            <TextField
              type="number"
              variant="outlined"
              size="small"
              label="session"
              margin="normal"
              color="secondary"
              {...field}
              slotProps={{
                input: {
                  style: { color: themes[theme].primary.contrastText },
                },

                inputLabel: {
                  style: { color: themes[theme].secondary.main },
                }
              }} />
          )}
        />
        {errors.session && <div className="error">This field is required</div>}
        <br></br>
        <Controller
          name="season_type"
          control={control}
          rules={{ required: true }}
          label="sesaon type"
          render={({ field: { value, onChange } }) => (
            <TextField
              select
              value={value}
              onChange={onChange}
              label="season type"
              margin="normal"
              color="secondary"
              sx={{ input: { color: "primary.contrastText" } }}
              slotProps={{
                input: {
                  style: { color: themes[theme].primary.contrastText },
                },

                inputLabel: {
                  style: { color: themes[theme].secondary.main },
                }
              }}>
              <MenuItem value="designer" sx={{ color: "primary.contrastText" }}>
                design
              </MenuItem>
              <MenuItem
                value="developer"
                sx={{ color: "primary.contrastText" }}
              >
                Development
              </MenuItem>
            </TextField>
          )}
        />
        {errors.season_type && (
          <div className="error">This field is required</div>
        )}
        <br></br>
        <br></br>
        <label>Ongoing</label>
        <Controller
          name="is_ongoing"
          control={control}
          render={({ field: { value, onChange } }) => (
            <Checkbox
              checked={value}
              onChange={onChange}
              variant="outlined"
              color="secondary"
            />
          )}
        />

        <br></br>
        <input
          type="submit"
          value="create"
          style={{ backgroundColor: themes[theme].secondary.main }}
        />
      </form>
    </div>
  );
}
