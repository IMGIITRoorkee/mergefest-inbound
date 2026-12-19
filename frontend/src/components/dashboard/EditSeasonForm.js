import { useForm, Controller } from "react-hook-form";
import Checkbox from "@mui/material/Checkbox";
import MenuItem from "@mui/material/MenuItem";
import { TextField } from "@mui/material";
import { useSelector } from "react-redux";
import { useUpdateSeasonMutation } from "../../services/api";
import themes from "../../theme";

export default function EditSeasonForm(props) {
  const seasonCard = useSelector((state) => state.season.seasonCard);
  const theme = useSelector((state) => state.theme.theme);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      is_ongoing: seasonCard.ongoing,
      session: seasonCard.session,
      season_type: seasonCard.season_type,
      name: seasonCard.name,
    },
  });
  const [updateSeason] = useUpdateSeasonMutation();
  const onSubmit = (data) => {
    updateSeason({ id: seasonCard.sid, ...data })
      .unwrap()
      .then(() => props.onClose());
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
              {...field}
              slotProps={{
                input: {
                  style: { color: themes[theme].primary.contrastText },
                },

                inputLabel: {
                  style: { color: themes[theme].secondary.contrastText },
                },
              }}
            />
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
                },
              }}
            />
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
                },
              }}
            >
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
        {errors.is_ongoing && (
          <div className="error">This field is required</div>
        )}

        <br></br>
        <input
          type="submit"
          value="commit"
          style={{ backgroundColor: themes[theme].secondary.main }}
        />
      </form>
    </div>
  );
}
