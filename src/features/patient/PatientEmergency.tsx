import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import { PageHeader } from '@/components/common/PageHeader';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Ambulance, Loader2, LocateFixed, MapPin, Phone, Users } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { createEmergencyRequest, type EmergencyType } from '@/services/emergency.service';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { PublicFooter } from '@/components/layout/PublicFooter';

const emergencyTypes: EmergencyType[] = [
  'Accident',
  'Heart Attack',
  'Breathing Difficulty',
  'Pregnancy Emergency',
  'Injury',
  'Other',
];

async function reverseGeocodeDistrict(latitude: number, longitude: number): Promise<string> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
    );
    if (!response.ok) return '';
    const geo = await response.json();
    const address = geo?.address ?? {};
    const districtLabel =
      address.state_district ||
      address.county ||
      address.city_district ||
      address.city ||
      address.town ||
      address.village ||
      '';
    return districtLabel ? String(districtLabel) : '';
  } catch {
    return '';
  }
}

export default function PatientEmergency() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [sending, setSending] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [locating, setLocating] = useState(false);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [patientCount, setPatientCount] = useState(1);
  const [emergencyType, setEmergencyType] = useState<EmergencyType>('Accident');
  const [description, setDescription] = useState('');
  const [locationHint, setLocationHint] = useState('');
  const [district, setDistrict] = useState('');
  const [resolvingDistrict, setResolvingDistrict] = useState(false);

  const getGuestPatient = () => {
    const key = 'hcs_guest_patient_id';
    let guestId = localStorage.getItem(key);
    if (!guestId) {
      guestId = `GUEST_${Date.now()}`;
      localStorage.setItem(key, guestId);
    }
    return {
      patientId: guestId,
      patientName: 'Guest Patient',
    };
  };

  function runLocationFetch(opts?: { silent?: boolean }) {
    const silent = Boolean(opts?.silent);

    if (!navigator.geolocation) {
      if (!silent) {
        toast({
          title: 'This browser can’t use GPS',
          description: 'Try another device or browser if you can, or continue and add a short location hint so responders know where to head.',
        });
      }
      return;
    }

    setLocating(true);

    const onSuccess = async (position: GeolocationPosition) => {
      const latitude = Number(position.coords.latitude.toFixed(6));
      const longitude = Number(position.coords.longitude.toFixed(6));
      setCoords({ latitude, longitude });
      setLocating(false);
      if (!silent) {
        toast({ title: 'Location fetched', description: 'Latitude and longitude captured successfully.' });
      }

      setResolvingDistrict(true);
      setDistrict('');
      const label = await reverseGeocodeDistrict(latitude, longitude);
      setDistrict(label);
      setResolvingDistrict(false);
    };

    const onFinalError = () => {
      setLocating(false);
      setResolvingDistrict(false);
      setDistrict('');
      if (!silent) {
        toast({
          title: 'We’ll sync your location when you’re ready',
          description:
            'Turning location on helps dispatch and hospitals reach you faster in a real emergency. Allow it for this site in your browser, then tap Fetch My Location again—we’ll load coordinates and district as soon as it’s allowed.',
        });
      }
    };

    // Fast-first strategy:
    // 1) Try cached/quick location for immediate response.
    // 2) Fallback to fresh GPS with better accuracy if needed.
    navigator.geolocation.getCurrentPosition(
      onSuccess,
      () => {
        navigator.geolocation.getCurrentPosition(onSuccess, onFinalError, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        });
      },
      { enableHighAccuracy: false, timeout: 2500, maximumAge: 120000 },
    );
  }

  const runLocationFetchRef = useRef(runLocationFetch);
  runLocationFetchRef.current = runLocationFetch;

  useEffect(() => {
    runLocationFetchRef.current({ silent: true });
  }, []);

  const handleLocate = () => runLocationFetch({ silent: false });

  const submitEmergencyRequest = async () => {
    setShowConfirm(false);
    if (!coords) {
      toast({ title: 'Location is required', description: 'Please fetch your location first.', variant: 'destructive' });
      return;
    }
    if (!/^[0-9]{10}$/.test(phoneNumber.trim())) {
      toast({ title: 'Invalid phone number', description: 'Enter exactly 10 digits.', variant: 'destructive' });
      return;
    }
    if (!Number.isFinite(patientCount) || patientCount < 1) {
      toast({ title: 'Invalid patient count', description: 'Patient count must be at least 1.', variant: 'destructive' });
      return;
    }

    setSending(true);
    try {
      const identity = user
        ? { patientId: user.id, patientName: user.name }
        : getGuestPatient();

      await createEmergencyRequest({
        patientId: identity.patientId,
        patientName: identity.patientName,
        phoneNumber: phoneNumber.trim(),
        patientCount,
        emergencyType,
        description: description.trim(),
        locationHint: locationHint.trim(),
        district: district.trim(),
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      toast({ title: 'Emergency request sent', description: 'Admin team has been notified.' });
      setPhoneNumber('');
      setPatientCount(1);
      setEmergencyType('Accident');
      setDescription('');
      setLocationHint('');
      setDistrict('');
      setResolvingDistrict(false);
    } catch {
      toast({ title: 'Failed to send emergency request', variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = () => {
    setShowConfirm(true);
  };

  return (
    <div className="min-h-screen bg-background pb-28 md:pb-16">
      <PublicNavbar />

      <section className="container mx-auto px-4 py-8 sm:py-10">
        <div className="mx-auto max-w-4xl space-y-6 animate-in-up">
          <div className="rounded-3xl border bg-card p-6 sm:p-8">
            <PageHeader title="Emergency Services" description="Request immediate medical assistance with live location in seconds." />
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge variant="outline" className="rounded-full">24/7 Response</Badge>
              <Badge variant="outline" className="rounded-full">Live Admin Alerts</Badge>
              <Badge variant="outline" className="rounded-full">Fast Dispatch</Badge>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Ambulance className="h-5 w-5 text-destructive" />
                  Emergency Request Form
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="rounded-xl border bg-muted/40 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium">Current Location</p>
                      <p className="text-xs text-muted-foreground">
                        We detect your GPS and district automatically when you open this page. Use the button to refresh.
                      </p>
                    </div>
                    <Button variant="outline" className="rounded-xl w-full sm:w-auto" onClick={handleLocate} disabled={locating}>
                      {locating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <LocateFixed className="h-4 w-4 mr-2" />}
                      {locating ? 'Fetching...' : 'Fetch My Location'}
                    </Button>
                  </div>
                  <div className="mt-3 flex items-center gap-2 text-sm">
                    <MapPin className={`h-4 w-4 ${coords ? 'text-success' : 'text-muted-foreground'}`} />
                    <span className={coords ? 'text-foreground' : 'text-muted-foreground'}>
                      {coords
                        ? `${coords.latitude}, ${coords.longitude}`
                        : locating
                          ? 'Detecting GPS...'
                          : 'Location not available yet'}
                    </span>
                  </div>
                  <div className="mt-1 text-sm">
                    <span className="text-muted-foreground">District: </span>
                    <span className={district ? 'text-foreground' : 'text-muted-foreground'}>
                      {!coords
                        ? locating
                          ? 'Waiting for GPS...'
                          : '—'
                        : resolvingDistrict
                          ? 'Detecting...'
                          : district || '—'}
                    </span>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label>Phone Number</Label>
                    <div className="relative">
                      <Phone className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={phoneNumber}
                        onChange={(event) => setPhoneNumber(event.target.value.replace(/\D/g, '').slice(0, 10))}
                        className="rounded-xl pl-9"
                        inputMode="numeric"
                        maxLength={10}
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Patient Count</Label>
                    <div className="relative">
                      <Users className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        type="number"
                        min={1}
                        value={patientCount}
                        onChange={(event) => setPatientCount(Math.max(1, Number(event.target.value) || 1))}
                        className="rounded-xl pl-9"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <Label>Emergency Type</Label>
                  <Select value={emergencyType} onValueChange={(value) => setEmergencyType(value as EmergencyType)}>
                    <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {emergencyTypes.map((type) => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Description (Optional)</Label>
                  <Textarea
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    className="rounded-xl"
                    placeholder="Describe the emergency briefly..."
                  />
                </div>

                <div>
                  <Label>Location Hint (Optional)</Label>
                  <Input
                    value={locationHint}
                    onChange={(event) => setLocationHint(event.target.value)}
                    className="rounded-xl"
                    placeholder="Near gate 2, 3rd floor, opposite pharmacy..."
                  />
                </div>

                <Button className="rounded-xl w-full sm:w-fit" onClick={handleSubmit} disabled={sending}>
                  {sending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                  {sending ? 'Sending...' : 'Send Emergency Request'}
                </Button>
              </CardContent>
            </Card>

            <Card className="rounded-2xl h-fit">
              <CardHeader>
                <CardTitle className="text-base">Live Request Preview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground mb-1">Emergency Type</p>
                  <p className="font-medium">{emergencyType}</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground mb-1">Phone Number</p>
                  <p className="font-medium">{phoneNumber || '-'}</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground mb-1">Patient Count</p>
                  <p className="font-medium">{patientCount}</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground mb-1">Coordinates</p>
                  <p className="font-medium break-all">{coords ? `${coords.latitude}, ${coords.longitude}` : '-'}</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground mb-1">District</p>
                  <p className="font-medium">{district || '-'}</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground mb-1">Description</p>
                  <p className="font-medium">{description || '-'}</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground mb-1">Location Hint</p>
                  <p className="font-medium">{locationHint || '-'}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <PublicFooter />

      <ConfirmDialog
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title="Confirm Emergency Request"
        description="You are sending an emergency ambulance request. Please proceed only for genuine emergencies. Misuse may lead to delays for critical patients and you take full responsibility for this request."
        confirmLabel={sending ? 'Sending...' : 'Yes, Send Request'}
        variant="destructive"
        onConfirm={submitEmergencyRequest}
      />
    </div>
  );
}
