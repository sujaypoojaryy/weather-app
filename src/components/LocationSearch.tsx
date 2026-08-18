import { useState } from "react";
import { Loader2, LocateFixed, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LocationSearch({
  onSearch,
  loading,
  onGeolocationError,
}: {
  onSearch: (location: string) => void;
  loading: boolean;
  onGeolocationError: (message: string) => void;
}) {
  const [value, setValue] = useState("");
  const [locating, setLocating] = useState(false);

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      onGeolocationError("This browser does not support location access.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = `${position.coords.latitude.toFixed(4)},${position.coords.longitude.toFixed(4)}`;
        setValue(coords);
        setLocating(false);
        onSearch(coords);
      },
      () => {
        setLocating(false);
        onGeolocationError("Location permission was denied. Type a place name instead.");
      },
      { timeout: 10_000 },
    );
  }

  return (
    <form
      className="flex flex-col gap-3 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim()) onSearch(value.trim());
      }}
    >
      <label htmlFor="location" className="sr-only">
        Location
      </label>
      <Input
        id="location"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="City, postal code, landmark, or 19.07,72.87"
        className="h-12 flex-1 bg-card text-base"
      />
      <div className="flex gap-3">
        <Button type="submit" disabled={loading || !value.trim()} className="h-12 px-6">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Search className="h-4 w-4" aria-hidden />
          )}
          Get weather
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="h-12 px-4"
          onClick={useMyLocation}
          disabled={locating || loading}
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <LocateFixed className="h-4 w-4" aria-hidden />
          )}
          Use my location
        </Button>
      </div>
    </form>
  );
}
