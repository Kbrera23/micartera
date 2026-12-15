import { useEffect, useState } from 'react';
import { LayoutDashboard, Receipt, Gift, Tag, ChevronsUpDown, LogOut, Settings, User as UserIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

interface SidebarProps {
  currentSection: string;
  onSectionChange: (section: string) => void;
}

const navItems = [
  { id: 'dashboard', label: 'Resumen', icon: LayoutDashboard },
  { id: 'gastos', label: 'Gastos', icon: Receipt },
  { id: 'objetivos', label: 'Metas', icon: Gift },
  { id: 'categorias', label: 'Categorías', icon: Tag },
];

export const Sidebar = ({ currentSection, onSectionChange }: SidebarProps) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { user, signOut } = useAuth();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string>('Usuario');

  // ✅ Cargar y escuchar cambios en el perfil
  useEffect(() => {
    if (!user) return;

    // Función para cargar datos del perfil
    const loadProfile = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('avatar_url, display_name')
          .eq('user_id', user.id)
          .maybeSingle();

        if (error) {
          console.error('Error cargando perfil:', error);
          return;
        }

        if (data) {
          // Actualizar avatar
          if (data.avatar_url) {
            setAvatarUrl(data.avatar_url);
          }
          
          // Actualizar nombre (prioridad: BD > metadata > email)
          const profileName = data.display_name || 
                            user.user_metadata?.full_name || 
                            user.user_metadata?.name || 
                            user.email?.split('@')[0] || 
                            'Usuario';
          setDisplayName(profileName);
        } else {
          // Si no hay perfil en BD, usar metadata
          const metaName = user.user_metadata?.full_name || 
                          user.user_metadata?.name || 
                          user.email?.split('@')[0] || 
                          'Usuario';
          setDisplayName(metaName);
        }
      } catch (error) {
        console.error('Error en loadProfile:', error);
      }
    };

    // Cargar inmediatamente
    loadProfile();

    // ✅ Escuchar cambios en tiempo real
    const channel = supabase
      .channel('profile_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${user.id}`,  // ✅ CORREGIDO: usar 'id' no 'user_id'
        },
        (payload) => {
          console.log('✅ Perfil actualizado:', payload);
          loadProfile();
        }
      )
      .subscribe();

    // Cleanup
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Calcular iniciales del nombre actualizado
  const initials = displayName
    .split(/\s+/)
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'U';

  return (
    <aside className="fixed inset-y-0 left-0 z-40 w-[232px] flex flex-col border-r border-border bg-background">
      {/* Marca */}
      <div className="h-16 flex items-center px-5">
        <span className="cifra text-[22px] text-foreground">micartera</span>
      </div>

      {/* Navegación */}
      <nav className="flex-1 px-3 pt-2">
        <ul className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentSection === item.id;
            return (
              <li key={item.id}>
                <button
                  onClick={() => onSectionChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'w-full flex items-center gap-3 rounded-md px-3 py-2 text-[15px] transition-colors',
                    isActive
                      ? 'bg-card text-foreground font-medium shadow-[0_0_0_1px_hsl(var(--border))]'
                      : 'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Usuario */}
      <div className="p-3 border-t border-border">
        <DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
          <DropdownMenuTrigger asChild>
            <button
              aria-label="Abrir menú de usuario"
              className="w-full flex items-center gap-3 rounded-md p-2 text-left hover:bg-sidebar-accent/60 outline-none transition-colors"
            >
              <Avatar className="h-8 w-8 shrink-0">
                {avatarUrl ? <AvatarImage src={avatarUrl} alt={displayName} /> : null}
                <AvatarFallback className="text-xs font-medium bg-foreground text-background">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate text-foreground">{displayName}</p>
                <p className="text-xs text-muted-foreground truncate">{user?.email ?? 'Usuario'}</p>
              </div>
              <ChevronsUpDown className="h-4 w-4 text-muted-foreground shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" sideOffset={8} className="w-52">
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault();
                setIsMenuOpen(false);
                requestAnimationFrame(() => {
                  document.body.style.pointerEvents = '';
                  onSectionChange('perfil');
                });
              }}
              className="cursor-pointer"
            >
              <UserIcon className="mr-2 h-4 w-4" />
              <span>Perfil</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault();
                setIsMenuOpen(false);
                requestAnimationFrame(() => {
                  document.body.style.pointerEvents = '';
                  onSectionChange('configuracion');
                });
              }}
              className="cursor-pointer"
            >
              <Settings className="mr-2 h-4 w-4" />
              <span>Configuración</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => { setIsMenuOpen(false); signOut(); }}
              className="cursor-pointer text-destructive focus:text-destructive"
            >
              <LogOut className="mr-2 h-4 w-4" />
              <span>Cerrar sesión</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
};
