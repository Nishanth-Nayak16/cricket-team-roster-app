import { useEffect, useMemo, useState } from 'react';
import {
  Alert, AppBar, Avatar, Box, Button, Card, CardContent, Chip, Container,
  Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControl,
  Grid, IconButton, InputAdornment, InputLabel, MenuItem, Paper, Select,
  Snackbar, Stack, Tab, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Tabs, TextField, Toolbar, Tooltip, Typography
} from '@mui/material';
import UploadRoundedIcon from '@mui/icons-material/UploadRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import CheckroomRoundedIcon from '@mui/icons-material/CheckroomRounded';
import PhoneRoundedIcon from '@mui/icons-material/PhoneRounded';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import TagRoundedIcon from '@mui/icons-material/TagRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import PersonAddAlt1RoundedIcon from '@mui/icons-material/PersonAddAlt1Rounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import { defaultBackupData } from './defaultData';

type RosterMember = {
  id: string;
  name: string;
  category: string;
  isIcon?: boolean;
  round?: number;
  price?: number;
  phone: string;
  jerseyName: string;
  jerseyNumber: string;
};

type TeamRoster = {
  id: string;
  name: string;
  icon: string;
  owner: string;
  points: number;
  members: RosterMember[];
};

type UnsoldPlayer = {
  id: string;
  name: string;
  category: string;
  round?: number;
};

type PortalState = {
  teams: TeamRoster[];
  unsold: UnsoldPlayer[];
  updatedAt: string;
};

const STORAGE_KEY = 'cricket-team-jersey-portal-v1';

function buildStateFromAuctionJson(raw: any): PortalState {
  if (!raw || !Array.isArray(raw.teams) || !Array.isArray(raw.players)) {
    throw new Error('Invalid auction backup JSON format.');
  }
  const playerMap = new Map<string, any>();
  raw.players.forEach((p: any) => {
    if (p && p.id) playerMap.set(String(p.id), p);
  });

  const assignedIds = new Set<string>();

  const teams: TeamRoster[] = raw.teams.map((t: any) => {
    const teamId = String(t.id ?? t.name ?? '');
    const teamName = String(t.name ?? teamId);
    const iconName = String(t.icon ?? '');
    const existingMembers: any[] = Array.isArray(t.members) ? t.members : [];
    const existingById = new Map(existingMembers.map((m: any) => [String(m.id), m]));

    // Ensure Team Icon is always included in the roster as Slot 1
    const iconId = `icon-${teamId}`;
    const savedIcon = existingById.get(iconId);
    const iconMember: RosterMember = {
      id: iconId,
      name: iconName || `${teamName} Icon`,
      category: savedIcon?.category || 'Team Icon',
      isIcon: true,
      phone: String(savedIcon?.phone ?? ''),
      jerseyName: String(savedIcon?.jerseyName ?? iconName.toUpperCase()),
      jerseyNumber: String(savedIcon?.jerseyNumber ?? '')
    };

    const playerIds: string[] = Array.isArray(t.players) ? t.players.map(String) : [];
    const boughtMembers: RosterMember[] = playerIds.map((pid) => {
      assignedIds.add(pid);
      const p = playerMap.get(pid);
      const saved = existingById.get(pid);
      const pName = String(p?.name ?? saved?.name ?? pid);
      const pCat = String(p?.category ?? saved?.category ?? 'Player');
      return {
        id: pid,
        name: pName,
        category: pCat,
        isIcon: false,
        round: p?.round ?? saved?.round,
        price: p?.price ?? saved?.price,
        phone: String(saved?.phone ?? p?.phone ?? ''),
        jerseyName: String(saved?.jerseyName ?? p?.jerseyName ?? pName.toUpperCase()),
        jerseyNumber: String(saved?.jerseyNumber ?? p?.jerseyNumber ?? '')
      };
    });

    // Preserve any extra custom-added members if restoring a portal backup
    const extraMembers: RosterMember[] = existingMembers
      .filter((m: any) => !m.isIcon && !playerIds.includes(String(m.id)))
      .map((m: any) => ({
        id: String(m.id),
        name: String(m.name),
        category: String(m.category || 'Player'),
        isIcon: false,
        phone: String(m.phone ?? ''),
        jerseyName: String(m.jerseyName ?? String(m.name).toUpperCase()),
        jerseyNumber: String(m.jerseyNumber ?? '')
      }));

    return {
      id: teamId,
      name: teamName,
      icon: iconName,
      owner: String(t.owner ?? ''),
      points: Number(t.points ?? 0),
      members: [iconMember, ...boughtMembers, ...extraMembers]
    };
  });

  const unsold: UnsoldPlayer[] = raw.players
    .filter((p: any) => p && p.id && !assignedIds.has(String(p.id)))
    .map((p: any) => ({
      id: String(p.id),
      name: String(p.name),
      category: String(p.category || 'Player'),
      round: p.round
    }));

  return {
    teams,
    unsold,
    updatedAt: new Date().toISOString()
  };
}

const money = (n: number) => n.toLocaleString('en-IN');

function App() {
  const [state, setState] = useState<PortalState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.teams)) return parsed;
      }
    } catch {
      // fall through to default backup
    }
    return buildStateFromAuctionJson(defaultBackupData);
  });

  const [selectedTeamId, setSelectedTeamId] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');
  const [onlyMissing, setOnlyMissing] = useState<boolean>(false);
  const [resetOpen, setResetOpen] = useState<boolean>(false);
  const [assignPlayerId, setAssignPlayerId] = useState<string>('');
  const [assignTeamId, setAssignTeamId] = useState<string>(state.teams[0]?.id ?? 'SGS');
  const [toast, setToast] = useState<string>('');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const activeTeams = useMemo(() => {
    if (selectedTeamId === 'ALL') return state.teams;
    return state.teams.filter((t) => t.id === selectedTeamId);
  }, [state.teams, selectedTeamId]);

  const stats = useMemo(() => {
    let totalMembers = 0;
    let phonesFilled = 0;
    let jerseyNamesFilled = 0;
    let jerseyNumbersFilled = 0;
    state.teams.forEach((t) => {
      t.members.forEach((m) => {
        totalMembers += 1;
        if (m.phone.trim()) phonesFilled += 1;
        if (m.jerseyName.trim()) jerseyNamesFilled += 1;
        if (m.jerseyNumber.trim()) jerseyNumbersFilled += 1;
      });
    });
    return { totalMembers, phonesFilled, jerseyNamesFilled, jerseyNumbersFilled };
  }, [state.teams]);

  function updateTeamMeta(teamId: string, field: 'owner' | 'icon', value: string) {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      teams: prev.teams.map((t) => {
        if (t.id !== teamId) return t;
        const updatedMembers =
          field === 'icon'
            ? t.members.map((m) =>
                m.isIcon
                  ? {
                      ...m,
                      name: value || `${t.name} Icon`,
                      jerseyName:
                        !m.jerseyName || m.jerseyName === t.icon.toUpperCase()
                          ? value.toUpperCase()
                          : m.jerseyName
                    }
                  : m
              )
            : t.members;
        return { ...t, [field]: value, members: updatedMembers };
      })
    }));
  }

  function updateMemberField(
    teamId: string,
    memberId: string,
    field: 'phone' | 'jerseyName' | 'jerseyNumber' | 'category',
    value: string
  ) {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      teams: prev.teams.map((t) => {
        if (t.id !== teamId) return t;
        return {
          ...t,
          members: t.members.map((m) => (m.id === memberId ? { ...m, [field]: value } : m))
        };
      })
    }));
  }

  function assignUnsoldPlayer() {
    const player = state.unsold.find((u) => u.id === assignPlayerId);
    if (!player) {
      setToast('Select an available player first.');
      return;
    }
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      unsold: prev.unsold.filter((u) => u.id !== player.id),
      teams: prev.teams.map((t) => {
        if (t.id !== assignTeamId) return t;
        return {
          ...t,
          members: [
            ...t.members,
            {
              id: player.id,
              name: player.name,
              category: player.category,
              isIcon: false,
              round: player.round,
              price: 0,
              phone: '',
              jerseyName: player.name.toUpperCase(),
              jerseyNumber: ''
            }
          ]
        };
      })
    }));
    setAssignPlayerId('');
    setToast(`Added ${player.name} to ${state.teams.find((t) => t.id === assignTeamId)?.name}.`);
  }

  function handleRestoreJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const nextState = buildStateFromAuctionJson(parsed);
        setState(nextState);
        setSelectedTeamId('ALL');
        setToast('Backup restored! Player names and categories loaded from JSON.');
      } catch {
        setToast('Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function exportPortalJson() {
    const payload = {
      teams: state.teams.map((t) => ({
        id: t.id,
        name: t.name,
        icon: t.icon,
        owner: t.owner,
        points: t.points,
        players: t.members.filter((m) => !m.isIcon).map((m) => m.id),
        members: t.members
      })),
      players: [
        ...state.teams.flatMap((t) =>
          t.members
            .filter((m) => !m.isIcon)
            .map((m) => ({
              id: m.id,
              name: m.name,
              category: m.category,
              round: m.round,
              status: 'sold',
              teamId: t.id,
              price: m.price ?? 0,
              phone: m.phone,
              jerseyName: m.jerseyName,
              jerseyNumber: m.jerseyNumber
            }))
        ),
        ...state.unsold.map((u) => ({
          id: u.id,
          name: u.name,
          category: u.category,
          round: u.round,
          status: 'available'
        }))
      ]
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'team-jersey-roster-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    setToast('Downloaded full portal backup JSON.');
  }

  function csvCell(v: string | number) {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function downloadCsv(filename: string, rows: (string | number)[][]) {
    const csv = '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportTeamCsv(t: TeamRoster) {
    const rows: (string | number)[][] = [
      ['Team', t.name, 'Team Owner', t.owner || '-', 'Team Icon', t.icon || '-', 'Total Squad', t.members.length],
      [],
      ['Slot', 'Role Tag', 'Player Name', 'Category', 'Phone Number', 'Name on Jersey', 'Number on Jersey', 'Auction Price (pts)']
    ];
    t.members.forEach((m, idx) => {
      rows.push([
        idx + 1,
        m.isIcon ? 'Team Icon' : 'Squad Player',
        m.name,
        m.category,
        m.phone,
        m.jerseyName,
        m.jerseyNumber,
        m.isIcon ? 'Icon' : m.price ?? 0
      ]);
    });
    downloadCsv(`${t.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-jersey-roster.csv`, rows);
    setToast(`Exported ${t.name} jersey & contact CSV.`);
  }

  function exportAllTeamsCsv() {
    const rows: (string | number)[][] = [
      ['Team', 'Team Owner', 'Team Icon', 'Slot', 'Role Tag', 'Player Name', 'Category', 'Phone Number', 'Name on Jersey', 'Number on Jersey', 'Auction Price (pts)']
    ];
    state.teams.forEach((t) => {
      t.members.forEach((m, idx) => {
        rows.push([
          t.name,
          t.owner,
          t.icon,
          idx + 1,
          m.isIcon ? 'Team Icon' : 'Squad Player',
          m.name,
          m.category,
          m.phone,
          m.jerseyName,
          m.jerseyNumber,
          m.isIcon ? 'Icon' : m.price ?? 0
        ]);
      });
    });
    downloadCsv('all-teams-jersey-rosters.csv', rows);
    setToast('Exported master jersey & contact CSV for all teams.');
  }

  function resetToLoadedDefault() {
    setState(buildStateFromAuctionJson(defaultBackupData));
    setSelectedTeamId('ALL');
    setResetOpen(false);
    setToast('Reset to initial auction backup data.');
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f4f6fa', pb: 6 }}>
      <AppBar position="static" elevation={0} sx={{ bgcolor: '#101d35' }}>
        <Toolbar sx={{ gap: 1.5, py: 1, flexWrap: 'wrap' }}>
          <Avatar sx={{ bgcolor: '#e7a83e', color: '#17233b', fontWeight: 900 }}>
            <CheckroomRoundedIcon />
          </Avatar>
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h6" fontWeight={800}>
              TEAM SQUAD &amp; JERSEY PORTAL
            </Typography>
            <Typography variant="caption" sx={{ color: '#bdc8dc' }}>
              OWNER &amp; TEAM ICON VIEW · ROSTER, PHONE &amp; JERSEY DETAILS
            </Typography>
          </Box>
          <Button
            color="inherit"
            variant="outlined"
            size="small"
            startIcon={<UploadRoundedIcon />}
            onClick={() => document.getElementById('restore-auction-json')?.click()}
            sx={{ borderColor: 'rgba(255,255,255,0.35)' }}
          >
            Restore Backup JSON
          </Button>
          <input
            id="restore-auction-json"
            hidden
            type="file"
            accept="application/json"
            onChange={handleRestoreJson}
          />
          <Button
            color="inherit"
            size="small"
            startIcon={<DownloadRoundedIcon />}
            onClick={exportAllTeamsCsv}
          >
            Export All CSV
          </Button>
          <Button
            color="inherit"
            size="small"
            startIcon={<DownloadRoundedIcon />}
            onClick={exportPortalJson}
          >
            Save JSON
          </Button>
          <Button
            color="inherit"
            size="small"
            startIcon={<RestartAltRoundedIcon />}
            onClick={() => setResetOpen(true)}
          >
            Reset
          </Button>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ mt: 3 }}>
        {/* Summary KPI Strip */}
        <Grid container spacing={2} sx={{ mb: 2.5 }}>
          {[
            { label: 'Total Squad Members (incl. Icons)', value: `${stats.totalMembers}` },
            { label: 'Phone Numbers Filled', value: `${stats.phonesFilled} / ${stats.totalMembers}` },
            { label: 'Jersey Names Filled', value: `${stats.jerseyNamesFilled} / ${stats.totalMembers}` },
            { label: 'Jersey Numbers Filled', value: `${stats.jerseyNumbersFilled} / ${stats.totalMembers}` }
          ].map((item) => (
            <Grid item xs={6} md={3} key={item.label}>
              <Card sx={{ borderRadius: 2.5 }}>
                <CardContent>
                  <Typography variant="body2" color="text.secondary">
                    {item.label}
                  </Typography>
                  <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>
                    {item.value}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        {/* Team Filter Tabs + Search & Unsold Assignment Bar */}
        <Paper sx={{ p: 2, mb: 2.5, borderRadius: 3 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', md: 'center' }}
            gap={2}
          >
            <Tabs
              value={selectedTeamId}
              onChange={(_, val) => setSelectedTeamId(val)}
              variant="scrollable"
              scrollButtons="auto"
            >
              <Tab
                value="ALL"
                icon={<GroupsRoundedIcon fontSize="small" />}
                iconPosition="start"
                label={`All Teams (${state.teams.length})`}
              />
              {state.teams.map((t) => (
                <Tab
                  key={t.id}
                  value={t.id}
                  label={`${t.name} (${t.members.length})`}
                />
              ))}
            </Tabs>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="center">
              <TextField
                size="small"
                placeholder="Search player, owner, jersey..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon fontSize="small" />
                    </InputAdornment>
                  )
                }}
              />
              <Button
                size="small"
                variant={onlyMissing ? 'contained' : 'outlined'}
                color={onlyMissing ? 'warning' : 'primary'}
                onClick={() => setOnlyMissing((v) => !v)}
              >
                {onlyMissing ? 'Showing Missing Only' : 'Filter Missing Details'}
              </Button>
            </Stack>
          </Stack>

          {state.unsold.length > 0 && (
            <>
              <Divider sx={{ my: 1.5 }} />
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ xs: 'stretch', sm: 'center' }}
                justifyContent="space-between"
                gap={1.5}
              >
                <Typography variant="body2" color="text.secondary">
                  <b>{state.unsold.length} unassigned player(s)</b> from backup JSON (e.g.{' '}
                  {state.unsold.map((u) => u.name).join(', ')}):
                </Typography>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                  <FormControl size="small" sx={{ minWidth: 180 }}>
                    <InputLabel>Unassigned Player</InputLabel>
                    <Select
                      label="Unassigned Player"
                      value={assignPlayerId}
                      onChange={(e) => setAssignPlayerId(e.target.value)}
                    >
                      {state.unsold.map((u) => (
                        <MenuItem key={u.id} value={u.id}>
                          {u.name} ({u.category})
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  <FormControl size="small" sx={{ minWidth: 130 }}>
                    <InputLabel>Add to Team</InputLabel>
                    <Select
                      label="Add to Team"
                      value={assignTeamId}
                      onChange={(e) => setAssignTeamId(e.target.value)}
                    >
                      {state.teams.map((t) => (
                        <MenuItem key={t.id} value={t.id}>
                          {t.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<PersonAddAlt1RoundedIcon />}
                    onClick={assignUnsoldPlayer}
                  >
                    Add to Squad
                  </Button>
                </Stack>
              </Stack>
            </>
          )}
        </Paper>

        {/* Team Roster Cards */}
        <Stack spacing={3}>
          {activeTeams.map((team) => {
            const q = search.trim().toLowerCase();
            const filteredMembers = team.members.filter((m) => {
              const matchesSearch =
                !q ||
                m.name.toLowerCase().includes(q) ||
                m.category.toLowerCase().includes(q) ||
                m.phone.toLowerCase().includes(q) ||
                m.jerseyName.toLowerCase().includes(q) ||
                m.jerseyNumber.toLowerCase().includes(q) ||
                team.owner.toLowerCase().includes(q) ||
                team.icon.toLowerCase().includes(q);
              const isIncomplete =
                !m.phone.trim() || !m.jerseyName.trim() || !m.jerseyNumber.trim();
              return matchesSearch && (!onlyMissing || isIncomplete);
            });

            const missingCount = team.members.filter(
              (m) => !m.phone.trim() || !m.jerseyName.trim() || !m.jerseyNumber.trim()
            ).length;

            const duplicateNumbers = new Set<string>();
            const seenNumbers = new Set<string>();
            team.members.forEach((m) => {
              const num = m.jerseyNumber.trim();
              if (!num) return;
              if (seenNumbers.has(num)) duplicateNumbers.add(num);
              seenNumbers.add(num);
            });

            return (
              <Paper key={team.id} sx={{ p: 2.5, borderRadius: 3 }}>
                {/* Team Header: Owner + Icon + Export */}
                <Stack
                  direction={{ xs: 'column', lg: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'stretch', lg: 'center' }}
                  gap={2}
                  sx={{ mb: 2 }}
                >
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                      <Typography variant="h5" fontWeight={800}>
                        {team.name}
                      </Typography>
                      <Chip
                        size="small"
                        color="primary"
                        label={`${team.members.length} Members (Icon + ${team.members.length - 1} Players)`}
                      />
                      {missingCount === 0 ? (
                        <Chip size="small" color="success" label="All Jersey & Phone Details Complete" />
                      ) : (
                        <Chip size="small" color="warning" label={`${missingCount} Pending Details`} />
                      )}
                      {duplicateNumbers.size > 0 && (
                        <Chip
                          size="small"
                          color="error"
                          label={`Duplicate Jersey #: ${[...duplicateNumbers].join(', ')}`}
                        />
                      )}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      Player Name &amp; Category are locked to the restored auction JSON. Edit Owner, Team Icon, Phone, Name on Jersey, and Jersey Number below.
                    </Typography>
                  </Box>

                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="center">
                    <TextField
                      size="small"
                      label="Team Owner"
                      placeholder="Enter owner name"
                      value={team.owner}
                      onChange={(e) => updateTeamMeta(team.id, 'owner', e.target.value)}
                      sx={{ minWidth: 190 }}
                    />
                    <TextField
                      size="small"
                      label="Team Icon"
                      value={team.icon}
                      onChange={(e) => updateTeamMeta(team.id, 'icon', e.target.value)}
                      sx={{ minWidth: 190 }}
                    />
                    <Button
                      variant="outlined"
                      size="medium"
                      startIcon={<DownloadRoundedIcon />}
                      onClick={() => exportTeamCsv(team)}
                    >
                      Export {team.name} CSV
                    </Button>
                  </Stack>
                </Stack>

                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
                  <Table size="small">
                    <TableHead sx={{ bgcolor: '#f5f7fb' }}>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 800, width: 64 }}>#</TableCell>
                        <TableCell sx={{ fontWeight: 800, minWidth: 210 }}>
                          <Stack direction="row" spacing={0.5} alignItems="center">
                            <span>Name</span>
                            <Tooltip title="Locked from auction JSON">
                              <LockRoundedIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                            </Tooltip>
                          </Stack>
                        </TableCell>
                        <TableCell sx={{ fontWeight: 800, minWidth: 140 }}>
                          <Stack direction="row" spacing={0.5} alignItems="center">
                            <span>Category</span>
                            <Tooltip title="Locked from auction JSON">
                              <LockRoundedIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                            </Tooltip>
                          </Stack>
                        </TableCell>
                        <TableCell sx={{ fontWeight: 800, minWidth: 185 }}>Phone Number</TableCell>
                        <TableCell sx={{ fontWeight: 800, minWidth: 210 }}>Name on Jersey</TableCell>
                        <TableCell sx={{ fontWeight: 800, minWidth: 145 }}>Number on Jersey</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredMembers.map((m) => {
                        const slotIndex = team.members.findIndex((x) => x.id === m.id) + 1;
                        const isDupNum =
                          m.jerseyNumber.trim() !== '' &&
                          duplicateNumbers.has(m.jerseyNumber.trim());

                        return (
                          <TableRow
                            key={m.id}
                            sx={{
                              bgcolor: m.isIcon ? '#fffbeb' : 'inherit',
                              '&:hover': { bgcolor: m.isIcon ? '#fef3c7' : '#f9fafc' }
                            }}
                          >
                            <TableCell>
                              <Typography variant="body2" fontWeight={700}>
                                {slotIndex}
                              </Typography>
                            </TableCell>

                            {/* Locked Name */}
                            <TableCell>
                              <Stack direction="row" spacing={1} alignItems="center">
                                <Typography fontWeight={700}>{m.name}</Typography>
                                {m.isIcon && (
                                  <Chip
                                    size="small"
                                    color="secondary"
                                    icon={<StarRoundedIcon />}
                                    label="Team Icon"
                                  />
                                )}
                              </Stack>
                              {!m.isIcon && m.price !== undefined && (
                                <Typography variant="caption" color="text.secondary">
                                  {m.round ? `Round ${m.round} · ` : ''}
                                  {money(m.price)} pts
                                </Typography>
                              )}
                            </TableCell>

                            {/* Category (locked for auction players; editable for Team Icon) */}
                            <TableCell>
                              {m.isIcon ? (
                                <FormControl size="small" fullWidth>
                                  <Select
                                    value={m.category}
                                    onChange={(e) =>
                                      updateMemberField(team.id, m.id, 'category', e.target.value)
                                    }
                                  >
                                    <MenuItem value="Team Icon">Team Icon</MenuItem>
                                    <MenuItem value="All-rounder">All-rounder</MenuItem>
                                    <MenuItem value="Batsman">Batsman</MenuItem>
                                    <MenuItem value="Bowler">Bowler</MenuItem>
                                  </Select>
                                </FormControl>
                              ) : (
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  color={m.category === 'Bowler' ? 'primary' : 'default'}
                                  label={m.category}
                                />
                              )}
                            </TableCell>

                            {/* Editable Phone Number */}
                            <TableCell>
                              <TextField
                                size="small"
                                fullWidth
                                placeholder="e.g. 9876543210"
                                value={m.phone}
                                onChange={(e) =>
                                  updateMemberField(team.id, m.id, 'phone', e.target.value)
                                }
                                InputProps={{
                                  startAdornment: (
                                    <InputAdornment position="start">
                                      <PhoneRoundedIcon fontSize="small" color="action" />
                                    </InputAdornment>
                                  )
                                }}
                              />
                            </TableCell>

                            {/* Editable Name on Jersey */}
                            <TableCell>
                              <TextField
                                size="small"
                                fullWidth
                                placeholder="JERSEY NAME"
                                value={m.jerseyName}
                                onChange={(e) =>
                                  updateMemberField(
                                    team.id,
                                    m.id,
                                    'jerseyName',
                                    e.target.value.toUpperCase()
                                  )
                                }
                                InputProps={{
                                  startAdornment: (
                                    <InputAdornment position="start">
                                      <BadgeRoundedIcon fontSize="small" color="action" />
                                    </InputAdornment>
                                  )
                                }}
                              />
                            </TableCell>

                            {/* Editable Number on Jersey */}
                            <TableCell>
                              <TextField
                                size="small"
                                fullWidth
                                placeholder="e.g. 18"
                                error={isDupNum}
                                helperText={isDupNum ? 'Duplicate #' : ''}
                                value={m.jerseyNumber}
                                onChange={(e) =>
                                  updateMemberField(
                                    team.id,
                                    m.id,
                                    'jerseyNumber',
                                    e.target.value.replace(/[^0-9]/g, '').slice(0, 3)
                                  )
                                }
                                InputProps={{
                                  startAdornment: (
                                    <InputAdornment position="start">
                                      <TagRoundedIcon fontSize="small" color="action" />
                                    </InputAdornment>
                                  )
                                }}
                              />
                            </TableCell>
                          </TableRow>
                        );
                      })}

                      {!filteredMembers.length && (
                        <TableRow>
                          <TableCell colSpan={6} align="center" sx={{ py: 3 }}>
                            <Typography variant="body2" color="text.secondary">
                              No players match the current filter.
                            </Typography>
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            );
          })}
        </Stack>
      </Container>

      <Dialog open={resetOpen} onClose={() => setResetOpen(false)}>
        <DialogTitle>Reset roster edits?</DialogTitle>
        <DialogContent>
          <Alert severity="warning">
            This clears all edited phone numbers, jersey names, jersey numbers, and owner names stored in this browser, restoring the initial auction backup state.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setResetOpen(false)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={resetToLoadedDefault}>
            Reset
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={!!toast} autoHideDuration={3500} onClose={() => setToast('')}>
        <Alert severity="info" onClose={() => setToast('')}>
          {toast}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default App;
