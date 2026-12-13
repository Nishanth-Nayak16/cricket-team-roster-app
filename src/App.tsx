import { useEffect, useMemo, useState } from 'react';
import {
  Alert, AppBar, Avatar, Box, Button, Card, CardContent, Chip, Container,
  Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControl,
  Grid, InputAdornment, InputLabel, MenuItem, Paper, Select,
  Snackbar, Stack, Tab, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Tabs, TextField, Toolbar, Tooltip, Typography,
  useMediaQuery, useTheme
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
  phone: string;
  jerseyName: string;
  jerseyNumber: string;
  jerseySize: string;
};

type TeamRoster = {
  id: string;
  name: string;
  icon: string;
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

const safeStr = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));
const STORAGE_KEY = 'cricket-team-jersey-portal-v2';
const JERSEY_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'] as const;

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

    const iconId = `icon-${teamId}`;
    const savedIcon = existingById.get(iconId);
    const iconMember: RosterMember = {
      id: iconId,
      name: iconName || `${teamName} Icon`,
      category:
        savedIcon?.category && savedIcon.category !== 'Team Icon'
          ? savedIcon.category
          : 'All-rounder',
      isIcon: true,
      phone: String(savedIcon?.phone ?? ''),
      jerseyName: String(savedIcon?.jerseyName ?? iconName.toUpperCase()),
      jerseyNumber: String(savedIcon?.jerseyNumber ?? ''),
      jerseySize: String(savedIcon?.jerseySize ?? '')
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
        phone: String(saved?.phone ?? p?.phone ?? ''),
        jerseyName: String(saved?.jerseyName ?? p?.jerseyName ?? pName.toUpperCase()),
        jerseyNumber: String(saved?.jerseyNumber ?? p?.jerseyNumber ?? ''),
        jerseySize: String(saved?.jerseySize ?? p?.jerseySize ?? '')
      };
    });

    const extraMembers: RosterMember[] = existingMembers
      .filter((m: any) => !m.isIcon && !playerIds.includes(String(m.id)))
      .map((m: any) => ({
        id: String(m.id),
        name: String(m.name),
        category: String(m.category || 'Player'),
        isIcon: false,
        phone: String(m.phone ?? ''),
        jerseyName: String(m.jerseyName ?? String(m.name).toUpperCase()),
        jerseyNumber: String(m.jerseyNumber ?? ''),
        jerseySize: String(m.jerseySize ?? '')
      }));

    return {
      id: teamId,
      name: teamName,
      icon: iconName,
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

function App() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [state, setState] = useState<PortalState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.teams)) {
          return {
            teams: parsed.teams.map((t: any) => ({
              id: safeStr(t?.id ?? t?.name),
              name: safeStr(t?.name ?? t?.id),
              icon: safeStr(t?.icon),
              points: Number(t?.points ?? 0),
              members: Array.isArray(t?.members)
                ? t.members.map((m: any) => ({
                    id: safeStr(m?.id),
                    name: safeStr(m?.name),
                    category: safeStr(m?.category || 'Player'),
                    isIcon: Boolean(m?.isIcon),
                    round: m?.round,
                    phone: safeStr(m?.phone),
                    jerseyName: safeStr(m?.jerseyName),
                    jerseyNumber: safeStr(m?.jerseyNumber),
                    jerseySize: safeStr(m?.jerseySize)
                  }))
                : []
            })),
            unsold: Array.isArray(parsed.unsold)
              ? parsed.unsold.map((u: any) => ({
                  id: safeStr(u?.id),
                  name: safeStr(u?.name),
                  category: safeStr(u?.category || 'Player'),
                  round: u?.round
                }))
              : [],
            updatedAt: safeStr(parsed.updatedAt) || new Date().toISOString()
          };
        }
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
  const [compactView, setCompactView] = useState<boolean>(true);
  const [editingTeams, setEditingTeams] = useState<Record<string, boolean>>({});
  const [completedEditTeams, setCompletedEditTeams] = useState<Record<string, boolean>>({});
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
    let jerseySizesFilled = 0;
    state.teams.forEach((t) => {
      t.members.forEach((m) => {
        totalMembers += 1;
        if (safeStr(m.phone).trim()) phonesFilled += 1;
        if (safeStr(m.jerseyName).trim()) jerseyNamesFilled += 1;
        if (safeStr(m.jerseyNumber).trim()) jerseyNumbersFilled += 1;
        if (safeStr(m.jerseySize).trim()) jerseySizesFilled += 1;
      });
    });
    return { totalMembers, phonesFilled, jerseyNamesFilled, jerseyNumbersFilled, jerseySizesFilled };
  }, [state.teams]);

  function updateMemberField(
    teamId: string,
    memberId: string,
    field: 'phone' | 'jerseyName' | 'jerseyNumber' | 'jerseySize' | 'category',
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
              phone: '',
              jerseyName: player.name.toUpperCase(),
              jerseyNumber: '',
              jerseySize: ''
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
              phone: m.phone,
              jerseyName: m.jerseyName,
              jerseyNumber: m.jerseyNumber,
              jerseySize: m.jerseySize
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
      ['Name', 'Category', 'Phone Number', 'Name on Jersey', 'Number on Jersey', 'Jersey Size']
    ];
    t.members.forEach((m) => {
      rows.push([
        m.name,
        m.isIcon ? 'All-rounder' : m.category,
        m.phone,
        m.jerseyName,
        m.jerseyNumber,
        m.jerseySize
      ]);
    });
    downloadCsv(`${t.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-jersey-roster.csv`, rows);
    setToast(`Exported ${t.name} jersey & contact CSV.`);
  }

  function exportAllTeamsCsv() {
    const rows: (string | number)[][] = [
      ['Team', 'Name', 'Category', 'Phone Number', 'Name on Jersey', 'Number on Jersey', 'Jersey Size']
    ];
    state.teams.forEach((t) => {
      t.members.forEach((m) => {
        rows.push([
          t.name,
          m.name,
          m.isIcon ? 'All-rounder' : m.category,
          m.phone,
          m.jerseyName,
          m.jerseyNumber,
          m.jerseySize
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
    <Box sx={{ minHeight: '100vh', bgcolor: '#f4f6fa', pb: 6, overflowX: 'hidden' }}>
      <AppBar position="static" elevation={0} sx={{ bgcolor: '#101d35' }}>
        <Toolbar sx={{ gap: 1, py: 1.25, flexWrap: 'wrap' }}>
          <Avatar sx={{ bgcolor: '#e7a83e', color: '#17233b', fontWeight: 900, width: 38, height: 38 }}>
            <CheckroomRoundedIcon fontSize="small" />
          </Avatar>
          <Box sx={{ flexGrow: 1, minWidth: 180 }}>
            <Typography variant={isMobile ? 'subtitle1' : 'h6'} fontWeight={800} lineHeight={1.2}>
              TEAM SQUAD &amp; JERSEY PORTAL
            </Typography>
            <Typography variant="caption" sx={{ color: '#bdc8dc' }}>
              PHONE &amp; JERSEY DETAILS
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button
              color="inherit"
              variant={compactView ? 'contained' : 'outlined'}
              size="small"
              onClick={() => setCompactView((v) => !v)}
              sx={{
                bgcolor: compactView ? '#e7a83e' : 'transparent',
                color: compactView ? '#17233b' : 'inherit',
                borderColor: 'rgba(255,255,255,0.35)',
                fontWeight: compactView ? 800 : 600,
                '&:hover': { bgcolor: compactView ? '#f0b854' : 'rgba(255,255,255,0.08)' }
              }}
            >
              {compactView ? 'Team View (Default)' : 'Show Team View'}
            </Button>
            <Button
              color="inherit"
              variant="outlined"
              size="small"
              startIcon={<UploadRoundedIcon />}
              onClick={() => document.getElementById('restore-auction-json')?.click()}
              sx={{ borderColor: 'rgba(255,255,255,0.35)' }}
            >
              Restore JSON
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
              All CSV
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
          </Stack>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ mt: { xs: 2, md: 3 }, px: { xs: 1.5, sm: 2.5, md: 3 } }}>
        {/* Summary KPI Strip */}
        <Grid container spacing={{ xs: 1.25, md: 2 }} sx={{ mb: 2 }}>
          {[
            { label: 'Total Squad Members', value: `${stats.totalMembers}` },
            { label: 'Phones Filled', value: `${stats.phonesFilled}/${stats.totalMembers}` },
            { label: 'Jersey Names', value: `${stats.jerseyNamesFilled}/${stats.totalMembers}` },
            { label: 'Jersey Numbers', value: `${stats.jerseyNumbersFilled}/${stats.totalMembers}` },
            { label: 'Jersey Sizes', value: `${stats.jerseySizesFilled}/${stats.totalMembers}` }
          ].map((item) => (
            <Grid item xs={6} sm={4} md={2.4} key={item.label}>
              <Card sx={{ borderRadius: 2.5, height: '100%' }}>
                <CardContent sx={{ p: { xs: 1.5, sm: 2 }, '&:last-child': { pb: { xs: 1.5, sm: 2 } } }}>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {item.label}
                  </Typography>
                  <Typography variant={isMobile ? 'h5' : 'h4'} fontWeight={800} sx={{ mt: 0.25 }}>
                    {item.value}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        {/* Team Filter Tabs + Search & Unsold Assignment Bar */}
        <Paper sx={{ p: { xs: 1.5, md: 2 }, mb: 2.5, borderRadius: 3 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', md: 'center' }}
            gap={1.5}
          >
            <Tabs
              value={selectedTeamId}
              onChange={(_, val) => setSelectedTeamId(val)}
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
            >
              <Tab
                value="ALL"
                icon={<GroupsRoundedIcon fontSize="small" />}
                iconPosition="start"
                label={`All (${state.teams.length})`}
              />
              {state.teams.map((t) => (
                <Tab
                  key={t.id}
                  value={t.id}
                  label={`${t.name} (${t.members.length})`}
                />
              ))}
            </Tabs>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="stretch">
              <TextField
                size="small"
                fullWidth={isMobile}
                placeholder="Search player or jersey..."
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
                variant={compactView ? 'contained' : 'outlined'}
                color={compactView ? 'secondary' : 'primary'}
                onClick={() => setCompactView((v) => !v)}
                sx={{ whiteSpace: 'nowrap', py: isMobile ? 1 : undefined }}
              >
                {compactView ? 'Show All Jersey Editor' : 'Team · Player · Category'}
              </Button>
              <Button
                size="small"
                variant={onlyMissing ? 'contained' : 'outlined'}
                color={onlyMissing ? 'warning' : 'primary'}
                onClick={() => setOnlyMissing((v) => !v)}
                sx={{ whiteSpace: 'nowrap', py: isMobile ? 1 : undefined }}
              >
                {onlyMissing ? 'Showing Missing Only' : 'Filter Missing'}
              </Button>
            </Stack>
          </Stack>

          {state.unsold.length > 0 && (
            <>
              <Divider sx={{ my: 1.5 }} />
              <Stack
                direction={{ xs: 'column', md: 'row' }}
                alignItems={{ xs: 'stretch', md: 'center' }}
                justifyContent="space-between"
                gap={1.25}
              >
                <Typography variant="body2" color="text.secondary">
                  <b>{state.unsold.length} unassigned player(s):</b>{' '}
                  {state.unsold.map((u) => u.name).join(', ')}
                </Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="stretch">
                  <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 180 } }}>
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
                  <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 130 } }}>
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
                    Add
                  </Button>
                </Stack>
              </Stack>
            </>
          )}
        </Paper>

        {/* Default Team View: Team Name, Player & Category, with Per-Team Edit Toggle */}
        {compactView ? (
          <Stack spacing={2}>
            {activeTeams.map((team) => {
              const q = safeStr(search).trim().toLowerCase();
              const isEditingTeam = !!editingTeams[team.id];
              const canExportTeamCsv = !!completedEditTeams[team.id];

              const filteredMembers = team.members.filter(
                (m) =>
                  !q ||
                  safeStr(m.name).toLowerCase().includes(q) ||
                  safeStr(m.category).toLowerCase().includes(q) ||
                  safeStr(m.phone).toLowerCase().includes(q) ||
                  safeStr(m.jerseyName).toLowerCase().includes(q) ||
                  safeStr(m.jerseyNumber).toLowerCase().includes(q) ||
                  safeStr(m.jerseySize).toLowerCase().includes(q) ||
                  teasafeStr(m.name).toLowerCase().includes(q)
              );



              function handleToggleTeamEdit() {
                if (!isEditingTeam) {
                  setEditingTeams((prev) => ({ ...prev, [team.id]: true }));
                  return;
                }
                setEditingTeams((prev) => ({ ...prev, [team.id]: false }));
                setCompletedEditTeams((prev) => ({ ...prev, [team.id]: true }));
                setToast(`${team.name} updated — CSV export ready.`);
              }

              return (
                <Paper key={team.id} sx={{ p: { xs: 1.75, md: 2.25 }, borderRadius: 3 }}>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    flexWrap="wrap"
                    gap={1}
                    sx={{ mb: 1.5 }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                      <Typography variant={isMobile ? 'h6' : 'h5'} fontWeight={800}>
                        {team.name}
                      </Typography>
                      <Chip size="small" label={`${filteredMembers.length} Players`} />

                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center">
                      {canExportTeamCsv && (
                        <Button
                          size="small"
                          variant="contained"
                          color="secondary"
                          startIcon={<DownloadRoundedIcon />}
                          onClick={() => exportTeamCsv(team)}
                        >
                          Export CSV
                        </Button>
                      )}
                      <Button
                        size="small"
                        variant={isEditingTeam ? 'contained' : 'outlined'}
                        color={isEditingTeam ? 'success' : 'primary'}
                        onClick={handleToggleTeamEdit}
                      >
                        {isEditingTeam ? 'Done' : 'Edit'}
                      </Button>
                    </Stack>
                  </Stack>

                  {isEditingTeam && isMobile ? (
                    <Stack spacing={1.25}>
                      {filteredMembers.map((m) => {
                                                return (
                          <Card key={m.id} variant="outlined" sx={{ borderRadius: 2 }}>
                            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                              <Stack
                                direction="row"
                                justifyContent="space-between"
                                alignItems="center"
                                sx={{ mb: 1 }}
                              >
                                <Typography fontWeight={800}>{m.name}</Typography>
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={m.isIcon ? 'All-rounder' : m.category}
                                />
                              </Stack>
                              <Stack spacing={1}>
                                <TextField
                                  size="small"
                                  fullWidth
                                  label="Phone Number"
                                  value={m.phone}
                                  onChange={(e) =>
                                    updateMemberField(team.id, m.id, 'phone', e.target.value)
                                  }
                                />
                                <TextField
                                  size="small"
                                  fullWidth
                                  label="Name on Jersey"
                                  value={m.jerseyName}
                                  onChange={(e) =>
                                    updateMemberField(
                                      team.id,
                                      m.id,
                                      'jerseyName',
                                      e.target.value.toUpperCase()
                                    )
                                  }
                                />
                                <TextField
                                  size="small"
                                  fullWidth
                                  label="Number on Jersey"
                                  value={m.jerseyNumber}
                                  onChange={(e) =>
                                    updateMemberField(
                                      team.id,
                                      m.id,
                                      'jerseyNumber',
                                      e.target.value.replace(/[^0-9]/g, '').slice(0, 3)
                                    )
                                  }
                                />
<FormControl size="small" fullWidth>
                                  <InputLabel>Jersey Size</InputLabel>
                                  <Select
                                    label="Jersey Size"
                                    value={JERSEY_SIZES.includes(m.jerseySize as any) ? m.jerseySize : ''}
                                    onChange={(e) =>
                                      updateMemberField(
                                        team.id,
                                        m.id,
                                        'jerseySize',
                                        String(e.target.value)
                                      )
                                    }
                                  >
                                    <MenuItem value="">
                                      <em>Select size</em>
                                    </MenuItem>
                                    {JERSEY_SIZES.map((sz) => (
                                      <MenuItem key={sz} value={sz}>
                                        {sz}
                                      </MenuItem>
                                    ))}
                                  </Select>
                                </FormControl>
                              </Stack>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </Stack>
                  ) : (
                    <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
                      <Table size="small">
                        <TableHead sx={{ bgcolor: '#f5f7fb' }}>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 800 }}>Player</TableCell>
                            <TableCell sx={{ fontWeight: 800 }}>Category</TableCell>
                            {isEditingTeam && (
                              <>
                                <TableCell sx={{ fontWeight: 800 }}>Phone Number</TableCell>
                                <TableCell sx={{ fontWeight: 800 }}>Name on Jersey</TableCell>
                                <TableCell sx={{ fontWeight: 800 }}>Number on Jersey</TableCell>
                                <TableCell sx={{ fontWeight: 800 }}>Jersey Size</TableCell>
                              </>
                            )}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {filteredMembers.map((m) => {
                                                        return (
                              <TableRow key={m.id}>
                                <TableCell>
                                  <Typography fontWeight={700}>{m.name}</Typography>
                                </TableCell>
                                <TableCell>
                                  <Chip
                                    size="small"
                                    variant="outlined"
                                    label={m.isIcon ? 'All-rounder' : m.category}
                                  />
                                </TableCell>
                                {isEditingTeam && (
                                  <>
                                    <TableCell>
                                      <TextField
                                        size="small"
                                        fullWidth
                                        placeholder="Phone"
                                        value={m.phone}
                                        onChange={(e) =>
                                          updateMemberField(team.id, m.id, 'phone', e.target.value)
                                        }
                                      />
                                    </TableCell>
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
                                      />
                                    </TableCell>
                                    <TableCell>
                                      <TextField
                                        size="small"
                                        fullWidth
                                        placeholder="#"
                                        value={m.jerseyNumber}
                                        onChange={(e) =>
                                          updateMemberField(
                                            team.id,
                                            m.id,
                                            'jerseyNumber',
                                            e.target.value.replace(/[^0-9]/g, '').slice(0, 3)
                                          )
                                        }
                                      />
                                    </TableCell>
                                    <TableCell>
<FormControl size="small" fullWidth>
                                  <InputLabel>Jersey Size</InputLabel>
                                  <Select
                                    label="Jersey Size"
                                    value={JERSEY_SIZES.includes(m.jerseySize as any) ? m.jerseySize : ''}
                                    onChange={(e) =>
                                      updateMemberField(
                                        team.id,
                                        m.id,
                                        'jerseySize',
                                        String(e.target.value)
                                      )
                                    }
                                  >
                                    <MenuItem value="">
                                      <em>Select size</em>
                                    </MenuItem>
                                    {JERSEY_SIZES.map((sz) => (
                                      <MenuItem key={sz} value={sz}>
                                        {sz}
                                      </MenuItem>
                                    ))}
                                  </Select>
                                </FormControl>
                                    </TableCell>
                                  </>
                                )}
                              </TableRow>
                            );
                          })}
                          {!filteredMembers.length && (
                            <TableRow>
                              <TableCell colSpan={isEditingTeam ? 6 : 2} align="center" sx={{ py: 2.5 }}>
                                <Typography variant="body2" color="text.secondary">
                                  No matching players.
                                </Typography>
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </Paper>
              );
            })}
          </Stack>
        ) : (
        <Stack spacing={2.5}>
          {activeTeams.map((team) => {
            const q = safeStr(search).trim().toLowerCase();
            const filteredMembers = team.members.filter((m) => {
              const matchesSearch =
                !q ||
                safeStr(m.name).toLowerCase().includes(q) ||
                safeStr(m.category).toLowerCase().includes(q) ||
                safeStr(m.phone).toLowerCase().includes(q) ||
                safeStr(m.jerseyName).toLowerCase().includes(q) ||
                safeStr(m.jerseyNumber).toLowerCase().includes(q);
              const isIncomplete =
                !safeStr(m.phone).trim() || !safeStr(m.jerseyName).trim() || !safeStr(m.jerseyNumber).trim() || !safeStr(m.jerseySize).trim();
              return matchesSearch && (!onlyMissing || isIncomplete);
            });

            const missingCount = team.members.filter(
              (m) => !safeStr(m.phone).trim() || !safeStr(m.jerseyName).trim() || !safeStr(m.jerseyNumber).trim() || !safeStr(m.jerseySize).trim()
            ).length;

            const duplicateNumbers = new Set<string>();
            const seenNumbers = new Set<string>();
            team.members.forEach((m) => {
              const num = safeStr(m.jerseyNumber).trim();
              if (!num) return;
              if (seenNumbers.has(num)) duplicateNumbers.add(num);
              seenNumbers.add(num);
            });

            return (
              <Paper key={team.id} sx={{ p: { xs: 1.75, md: 2.5 }, borderRadius: 3 }}>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'stretch', sm: 'center' }}
                  gap={1.5}
                  sx={{ mb: 2 }}
                >
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <Typography variant={isMobile ? 'h6' : 'h5'} fontWeight={800}>
                        {team.name}
                      </Typography>
                      <Chip
                        size="small"
                        color="primary"
                        label={`${team.members.length} Members`}
                      />
                      {missingCount === 0 ? (
                        <Chip size="small" color="success" label="Complete" />
                      ) : (
                        <Chip size="small" color="warning" label={`${missingCount} Pending`} />
                      )}

                    </Stack>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                      Name &amp; Category are locked to backup JSON. Edit Phone, Jersey Name &amp; Jersey Number.
                    </Typography>
                  </Box>

                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<DownloadRoundedIcon />}
                    onClick={() => exportTeamCsv(team)}
                    sx={{ alignSelf: { xs: 'stretch', sm: 'auto' }, py: isMobile ? 1 : undefined }}
                  >
                    Export {team.name} CSV
                  </Button>
                </Stack>

                {isMobile ? (
                  <Stack spacing={1.5}>
                    {filteredMembers.map((m) => {
                      const slotIndex = team.members.findIndex((x) => x.id === m.id) + 1;
                        safeStr(m.jerseyNumber).trim() !== '' &&
                        duplicateNumbers.has(safeStr(m.jerseyNumber).trim());

                      return (
                        <Card
                          key={m.id}
                          variant="outlined"
                          sx={{
                            borderRadius: 2.5,
                            bgcolor: m.isIcon ? '#fffbeb' : '#ffffff',
                            borderColor: m.isIcon ? '#fcd34d' : 'divider'
                          }}
                        >
                          <CardContent sx={{ p: 1.75, '&:last-child': { pb: 1.75 } }}>
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="flex-start"
                              gap={1}
                              sx={{ mb: 1.25 }}
                            >
                              <Box>
                                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                                  #{slotIndex}
                                </Typography>
                                <Typography variant="subtitle1" fontWeight={800} lineHeight={1.25}>
                                  {m.name}
                                </Typography>
                              </Box>
                              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                                {m.isIcon && (
                                  <Chip
                                    size="small"
                                    color="secondary"
                                    icon={<StarRoundedIcon />}
                                    label="Icon"
                                  />
                                )}
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  color={m.category === 'Bowler' ? 'primary' : 'default'}
                                  label={m.isIcon ? 'All-rounder' : m.category}
                                />
                              </Stack>
                            </Stack>

                            <Stack spacing={1.25}>
                              <TextField
                                size="medium"
                                fullWidth
                                label="Phone Number"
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

                              <TextField
                                size="medium"
                                fullWidth
                                label="Name on Jersey"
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

                              <TextField
                                size="medium"
                                fullWidth
                                label="Number on Jersey"
                                placeholder="e.g. 18"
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

<FormControl size="medium" fullWidth>
                                  <InputLabel>Jersey Size</InputLabel>
                                  <Select
                                    label="Jersey Size"
                                    value={JERSEY_SIZES.includes(m.jerseySize as any) ? m.jerseySize : ''}
                                    onChange={(e) =>
                                      updateMemberField(
                                        team.id,
                                        m.id,
                                        'jerseySize',
                                        String(e.target.value)
                                      )
                                    }
                                  >
                                    <MenuItem value="">
                                      <em>Select size</em>
                                    </MenuItem>
                                    {JERSEY_SIZES.map((sz) => (
                                      <MenuItem key={sz} value={sz}>
                                        {sz}
                                      </MenuItem>
                                    ))}
                                  </Select>
                                </FormControl>
                            </Stack>
                          </CardContent>
                        </Card>
                      );
                    })}

                    {!filteredMembers.length && (
                      <Paper variant="outlined" sx={{ p: 3, textAlign: 'center', borderRadius: 2 }}>
                        <Typography variant="body2" color="text.secondary">
                          No players match the current filter.
                        </Typography>
                      </Paper>
                    )}
                  </Stack>
                ) : (
                  <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: '#f5f7fb' }}>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 800, width: 56 }}>#</TableCell>
                          <TableCell sx={{ fontWeight: 800, minWidth: 210 }}>
                            <Stack direction="row" spacing={0.5} alignItems="center">
                              <span>Name</span>
                              <Tooltip title="Locked from auction JSON">
                                <LockRoundedIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                              </Tooltip>
                            </Stack>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 800, minWidth: 145 }}>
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
                          <TableCell sx={{ fontWeight: 800, minWidth: 135 }}>Jersey Size</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {filteredMembers.map((m) => {
                          const slotIndex = team.members.findIndex((x) => x.id === m.id) + 1;
                            safeStr(m.jerseyNumber).trim() !== '' &&
                            duplicateNumbers.has(safeStr(m.jerseyNumber).trim());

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

                              <TableCell>
                                <Stack direction="row" spacing={1} alignItems="center">
                                  <Typography fontWeight={700}>{m.name}</Typography>
                                  {m.isIcon && (
                                    <Chip
                                      size="small"
                                      color="secondary"
                                      icon={<StarRoundedIcon />}
                                      label="Icon"
                                    />
                                  )}
                                </Stack>
                              </TableCell>

                              <TableCell>
                                {m.isIcon ? (
                                  <FormControl size="small" fullWidth>
                                    <Select
                                      value={m.category === 'Team Icon' ? 'All-rounder' : m.category}
                                      onChange={(e) =>
                                        updateMemberField(team.id, m.id, 'category', e.target.value)
                                      }
                                    >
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

                              <TableCell>
                                <TextField
                                  size="small"
                                  fullWidth
                                  placeholder="e.g. 18"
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

                              <TableCell>
<FormControl size="small" fullWidth>
                                  <InputLabel>Jersey Size</InputLabel>
                                  <Select
                                    label="Jersey Size"
                                    value={JERSEY_SIZES.includes(m.jerseySize as any) ? m.jerseySize : ''}
                                    onChange={(e) =>
                                      updateMemberField(
                                        team.id,
                                        m.id,
                                        'jerseySize',
                                        String(e.target.value)
                                      )
                                    }
                                  >
                                    <MenuItem value="">
                                      <em>Select size</em>
                                    </MenuItem>
                                    {JERSEY_SIZES.map((sz) => (
                                      <MenuItem key={sz} value={sz}>
                                        {sz}
                                      </MenuItem>
                                    ))}
                                  </Select>
                                </FormControl>
                              </TableCell>
                            </TableRow>
                          );
                        })}

                        {!filteredMembers.length && (
                          <TableRow>
                            <TableCell colSpan={7} align="center" sx={{ py: 3 }}>
                              <Typography variant="body2" color="text.secondary">
                                No players match the current filter.
                              </Typography>
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </Paper>
            );
          })}
        </Stack>
        )}
      </Container>

      <Dialog open={resetOpen} onClose={() => setResetOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Reset roster edits?</DialogTitle>
        <DialogContent>
          <Alert severity="warning">
            This clears all edited phone numbers, jersey names, and jersey numbers stored in this browser, restoring the initial backup state.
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
