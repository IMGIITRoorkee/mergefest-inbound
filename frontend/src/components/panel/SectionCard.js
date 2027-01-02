import {
  Alert,
  Card,
  CardActionArea,
  CardContent,
  Typography,
  FormControl,
  TextField,
} from "@mui/material";
import { useForm } from "react-hook-form";
import { Controller } from "react-hook-form";
import { useSelector } from "react-redux";
import themes from "../../theme";
import { useEffect, useState } from "react";
import { useUpdateSectionalMarkMutation } from "../../services/api";

export default function SectionCard(props) {
  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    reset,
    formState: { errors, dirtyFields },
  } = useForm();
  const [updateSectionalMark] = useUpdateSectionalMarkMutation();
  const [error, setError] = useState("");
  useEffect(() => {
    if (!dirtyFields.marks) {
      setValue("marks", props.sectionData.marks);
    }
    if (!dirtyFields.comment) {
      setValue("comment", props.sectionData.comment);
    }
  }, [props.sectionData, setValue, dirtyFields.marks, dirtyFields.comment]);

  const onSubmit = async (data) => {
    setError("");
    try {
      await updateSectionalMark({ id: props.sectionData.id, ...data }).unwrap();
      const current = getValues();
      reset(data);
      for (const name of ["marks", "comment"]) {
        if (current[name] !== data[name]) {
          setValue(name, current[name], { shouldDirty: true });
        }
      }
    } catch (err) {
      setError(
        err?.data?.detail || "Could not save the marks. Please try again.",
      );
    }
  };
  const theme = useSelector((state) => state.theme.theme);
  return (
    <Card sx={{ margin: "2rem", padding: "2rem" }}>
      <CardActionArea>
        <Typography variant="h6" sx={{
          color: "primary.contrastText"
        }}>
          {props.sectionData.section.name}
        </Typography>
        <form onSubmit={handleSubmit(onSubmit)}>
          {error && (
            <Alert severity="error" onClose={() => setError("")}>
              {error}
            </Alert>
          )}
          <Controller
            name="marks"
            control={control}
            label="Marks"
            render={({ field }) => (
              <FormControl>
                <TextField
                  {...field}
                  labelId="Marks"
                  label="marks"
                  size="large"
                  color="secondary"
                  sx={{
                    input: { color: "primary.contrastText" },
                    width: "10rem",
                    margin: "1.5rem 0rem",
                  }}
                  slotProps={{
                    input: {
                      style: { color: themes[theme].primary.contrastText },
                    },

                    inputLabel: {
                      style: { color: themes[theme].secondary.main },
                    }
                  }}></TextField>
              </FormControl>
            )}
          />
          <Controller
            name="comment"
            control={control}
            label="Comment"
            render={({ field }) => (
              <FormControl>
                <TextField
                  {...field}
                  multiline
                  labelId="Comment"
                  label="Comment"
                  size="large"
                  color="secondary"
                  sx={{
                    input: { color: "primary.contrastText" },
                    width: "30rem",
                    margin: "1.5rem",
                  }}
                  slotProps={{
                    input: {
                      style: { color: themes[theme].primary.contrastText },
                    },

                    inputLabel: {
                      style: { color: themes[theme].secondary.main },
                    }
                  }}></TextField>
              </FormControl>
            )}
          />
          <br></br>

          <input
            type="submit"
            value="evaluate"
            style={{ backgroundColor: themes[theme].secondary.main }}
          />
        </form>
      </CardActionArea>
    </Card>
  );
}
