import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Settings, Globe, Eye, EyeOff, GraduationCap, UserCheck, Shield, User, ChevronDown, MessageCircle, BarChart3, Palette, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ThemeSelector } from "@/components/ThemeSelector";
import { LanguageSelector } from "@/components/LanguageSelector";
import { useLanguage } from "@/contexts/LanguageContext";
import FloatingChatWidget from "@/components/FloatingChatWidget";

import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useLocation, Link } from "wouter";

const createLoginSchema = (t: (key: string) => string) => z.object({
  username: z.string().min(1, t('auth.usernameRequired') || "Username is required"),
  password: z.string().min(1, t('auth.passwordRequired') || "Password is required"),
});

const createRegisterSchema = (t: (key: string) => string) => z.object({
  username: z.string().min(1, t('auth.usernameRequired') || "Username is required"),
  password: z.string().min(6, t('auth.passwordMinLength') || "Password must be at least 6 characters"),
  firstName: z.string().min(1, t('auth.firstNameRequired') || "First name is required"),
  lastName: z.string().min(1, t('auth.lastNameRequired') || "Last name is required"),
  email: z.string().email(t('auth.emailInvalid') || "Invalid email").optional().or(z.literal("")),
  userType: z.enum(["student", "faculty"]),
});

const languages: { code: 'ko' | 'en' | 'jp'; flag: string; name: string }[] = [
  { code: 'ko', flag: '🇰🇷', name: '한국어' },
  { code: 'en', flag: '🇺🇸', name: 'English' },
  { code: 'jp', flag: '🇯🇵', name: '日本語' },
];

interface CallNAskRoom {
  id: number;
  title: string;
  embedCode: string;
  callnaskConfig: { maxAgents: number };
  isCallnaskTemplate: boolean;
}

function CallNAskRoomsDropdown() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const { data: rooms, isLoading, error } = useQuery<CallNAskRoom[]>({
    queryKey: ['/api/callnask/rooms'],
  });

  const cloneMutation = useMutation({
    mutationFn: async (roomId: number) => {
      const response = await apiRequest('POST', `/api/callnask/rooms/${roomId}/clone`);
      return await response.json() as CallNAskRoom;
    },
    onSuccess: (newRoom) => {
      console.log('[✅ CLONE] 새 채팅방 생성 완료:', newRoom);
      setLocation(`/callnask/${newRoom.embedCode}`);
    },
    onError: (error: any) => {
      console.error('[❌ CLONE] 채팅방 복사 실패:', error);
      const errorMessage = error?.message || '채팅방을 생성하는 중 오류가 발생했습니다.';
      toast({
        title: '오류',
        description: errorMessage,
        variant: 'destructive',
      });
    },
  });

  console.log('[CALLNASK DROPDOWN]', { rooms, isLoading, error });

  // ✅ 템플릿 채팅방만 필터링
  const templateRooms = rooms?.filter(room => room.isCallnaskTemplate) || [];

  return (
    <Link href="/callnask">
      <Button 
        variant="outline" 
        size="sm"
        className="border-gray-200 hover:bg-gray-50"
        data-testid="button-summon"
      >
        <MessageCircle className="w-4 h-4 mr-2" />
        <span className="text-sm">myDelu</span>
      </Button>
    </Link>
  );
}

interface TestUser {
  id: string;
  username: string;
  password: string;
  name: string;
  email: string;
  age: number;
  gender: string;
  religion: string;
  occupation: string;
}

const testUsers: TestUser[] = [
  {
    id: "1",
    username: "test001",
    password: "test123",
    name: "박지후",
    email: "park.jihoo@elementary.ac.kr",
    age: 8,
    gender: "남성",
    religion: "기독교",
    occupation: "초등학생 2학년 (아동 전기)"
  },
  {
    id: "2",
    username: "test002",
    password: "test123",
    name: "최유나",
    email: "choi.yuna@elementary.ac.kr",
    age: 11,
    gender: "여성",
    religion: "불교",
    occupation: "초등학생 5학년 (아동 후기)"
  },
  {
    id: "3",
    username: "test003",
    password: "test123",
    name: "이민수",
    email: "lee.minsu@middle.ac.kr",
    age: 14,
    gender: "남성",
    religion: "천주교",
    occupation: "중학생 2학년 (초기 청소년기)"
  },
  {
    id: "4",
    username: "test004",
    password: "test123",
    name: "김민호",
    email: "kim.minho@university.ac.kr",
    age: 17,
    gender: "남성",
    religion: "기독교",
    occupation: "고등학생 (청소년기)"
  },
  {
    id: "5",
    username: "test005",
    password: "test123",
    name: "이수진",
    email: "lee.sujin@university.ac.kr",
    age: 20,
    gender: "여성",
    religion: "불교",
    occupation: "컴퓨터공학과 학생 (청년 전기)"
  },
  {
    id: "6",
    username: "test006",
    password: "test123",
    name: "최윤호",
    email: "choi.yunho@university.ac.kr",
    age: 22,
    gender: "남성",
    religion: "무교",
    occupation: "경영학과 학생 (청년 전기)"
  },
  {
    id: "7",
    username: "test007",
    password: "test123",
    name: "한민정",
    email: "han.minjung@university.ac.kr",
    age: 24,
    gender: "여성",
    religion: "불교",
    occupation: "심리학과 대학원생 (청년 전기)"
  },
  {
    id: "8",
    username: "test008",
    password: "test123",
    name: "강승현",
    email: "kang.seunghyun@university.ac.kr",
    age: 28,
    gender: "남성",
    religion: "천주교",
    occupation: "화학과 박사과정 (청년 후기)"
  },
  {
    id: "9",
    username: "test009",
    password: "test123",
    name: "윤수영",
    email: "yoon.sooyoung@university.ac.kr",
    age: 33,
    gender: "여성",
    religion: "기독교",
    occupation: "건축학과 연구원 (청년 후기)"
  },
  {
    id: "10",
    username: "test010",
    password: "test123",
    name: "정혜진",
    email: "jung.hyejin@university.ac.kr",
    age: 38,
    gender: "여성",
    religion: "기독교",
    occupation: "영어영문학과 교수 (중년 전기)"
  },
  {
    id: "11",
    username: "test011",
    password: "test123",
    name: "박지원",
    email: "park.jiwon@university.ac.kr",
    age: 45,
    gender: "여성",
    religion: "천주교",
    occupation: "수학과 교수 (중년 전기)"
  },
  {
    id: "12",
    username: "test012",
    password: "test123",
    name: "오지훈",
    email: "oh.jihoon@university.ac.kr",
    age: 56,
    gender: "남성",
    religion: "무교",
    occupation: "철학과 교수 (중년 후기)"
  },
  {
    id: "13",
    username: "test013",
    password: "test123",
    name: "임동혁",
    email: "lim.donghyuk@university.ac.kr",
    age: 68,
    gender: "남성",
    religion: "천주교",
    occupation: "법학과 명예교수 (원숙기)"
  }
];

export default function AuthPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const [showPassword, setShowPassword] = useState(false);
  const [selectedAccountType, setSelectedAccountType] = useState("");
  const [selectedTestUser, setSelectedTestUser] = useState<string>("");

  const loginSchema = createLoginSchema(t);
  const registerSchema = createRegisterSchema(t);

  type LoginData = z.infer<typeof loginSchema>;
  type RegisterData = z.infer<typeof registerSchema>;

  const loginForm = useForm<LoginData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const registerForm = useForm<RegisterData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      password: "",
      firstName: "",
      lastName: "",
      email: "",
      userType: "student",
    },
  });

  // Handle redirect with useEffect to avoid hooks issue
  // Support returnUrl from URL params or sessionStorage to redirect back to the original page after login
  useEffect(() => {
    if (user) {
      // First check URL params, then fallback to sessionStorage
      const urlParams = new URLSearchParams(window.location.search);
      let returnUrl = urlParams.get('returnUrl');
      
      // Fallback to sessionStorage if URL param not present
      if (!returnUrl) {
        returnUrl = sessionStorage.getItem('authReturnUrl');
      }
      
      // Clear sessionStorage after reading
      sessionStorage.removeItem('authReturnUrl');
      
      if (returnUrl && returnUrl.startsWith('/')) {
        setLocation(returnUrl);
      } else if (user.username === "master_admin") {
        setLocation("/master-admin");
      } else {
        setLocation("/");
      }
    }
  }, [user, setLocation]);

  const loginMutation = useMutation({
    mutationFn: async (data: LoginData) => {
      const response = await apiRequest("POST", "/api/login", data);
      return response.json();
    },
    onSuccess: async (userData) => {
      // Invalidate and refetch user data to ensure proper authentication state
      await queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      await queryClient.refetchQueries({ queryKey: ["/api/user"] });
      
      // 🚫 리다이렉션 중복 방지: useEffect에서 처리하므로 여기서는 제거
      // useEffect가 user 상태 변경을 감지해서 자동으로 리다이렉션 처리
    },
    onError: (error: Error) => {
      toast({
        title: t('auth.loginFailed'),
        description: t('auth.loginError'),
        variant: "destructive",
      });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (data: RegisterData) => {
      const response = await apiRequest("POST", "/api/register", data);
      return response.json();
    },
    onSuccess: async () => {
      // Invalidate and refetch user data to ensure proper authentication state
      await queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      await queryClient.refetchQueries({ queryKey: ["/api/user"] });
      
      toast({
        title: "회원가입 성공",
        description: "계정이 생성되었습니다. 로그인되었습니다.",
      });
      
      // Small delay to ensure auth state is updated before navigation
      setTimeout(() => {
        setLocation("/");
      }, 100);
    },
    onError: (error: Error) => {
      toast({
        title: "회원가입 실패",
        description: "이미 존재하는 학번/교번이거나 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const onLogin = (data: LoginData) => {
    console.log("로그인 시도:", data);
    loginMutation.mutate(data);
  };

  const onRegister = (data: RegisterData) => {
    registerMutation.mutate(data);
  };

  const handleTestUserSelect = (userId: string) => {
    if (!userId) return;
    
    const user = testUsers.find(u => u.id === userId);
    if (!user) return;
    
    setSelectedTestUser(userId);
    
    loginForm.setValue("username", user.username);
    loginForm.setValue("password", user.password);
    
    setTimeout(() => {
      const formData = { username: user.username, password: user.password };
      onLogin(formData);
    }, 100);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" 
         style={{ 
           background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
         }}>
      {/* Settings dropdown in top right */}
      <div className="fixed top-4 right-4 z-50">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button 
              variant="outline" 
              size="sm"
              className="bg-white/10 border-white/20 text-white hover:bg-white/20"
            >
              <Settings className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <div className="px-2 py-1">
              <div className="text-sm text-muted-foreground mb-2">{t('auth.themeSettings')}</div>
              <ThemeSelector />
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="w-full max-w-md mx-auto">
        {/* myDelu Button Only */}
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden px-12 py-16">
          <div className="flex justify-center">
            <CallNAskRoomsDropdown />
          </div>
        </div>
      </div>

      {/* Floating Chat Widget */}
      <FloatingChatWidget embedCode="3f419167-ada2-4361-be9d-5d9dd9c0d60f" />
    </div>
  );
}